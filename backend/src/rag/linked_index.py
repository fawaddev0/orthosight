"""Stage searchable children backed by verified Supabase parents."""
from __future__ import annotations

import hashlib
import json
import os
import re
import uuid
from pathlib import Path
from typing import Protocol

from qdrant_client import QdrantClient, models

from rag.book_chunks import TOKENIZER_REVISION, Child, Parent, count_tokens
from rag.embedding_generator import (
    VECTOR_SIZE,
    CloudflareEmbeddingModel,
    EmbeddingModel,
)
from rag.parent_store import ParentRow, SupabaseParentStore


class ParentStore(Protocol):
    def ensure(self, rows: list[ParentRow]) -> None: ...


def read_manifests(path: Path) -> tuple[list[Parent], list[Child]]:
    directories = sorted(p.parent for p in path.rglob('parents.jsonl'))
    if (path / 'parents.jsonl').exists() and path not in directories:
        directories.insert(0, path)
    if not directories:
        raise ValueError('No parent manifests found')
    parents: list[Parent] = []
    children: list[Child] = []
    for directory in directories:
        for line in (directory / 'parents.jsonl').read_text(encoding='utf-8').splitlines():
            parents.append(Parent.model_validate_json(line))
        for line in (directory / 'children.jsonl').read_text(encoding='utf-8').splitlines():
            children.append(Child.model_validate_json(line))
    parent_ids = {p.id for p in parents}
    if len(parent_ids) != len(parents) or len({c.id for c in children}) != len(children):
        raise ValueError('Duplicate manifest IDs')
    if not parents or not children:
        raise ValueError('No parent or child records')
    if any(re.search(r'[\ue000-\ue0ff]', parent.text + ' '.join(parent.heading_path)) for parent in parents):
        raise ValueError('Unresolved private-use glyphs in parent manifest')
    by_id = {p.id: p for p in parents}
    for child in children:
        parent = by_id.get(child.parent_id)
        if (parent is None or child.book != parent.book
                or not child.source_ids or any(not source.strip() for source in child.source_ids)
                or child.page_start > child.page_end
                or child.page_start < parent.page_start or child.page_end > parent.page_end
                or count_tokens(child.embedding_text) > (150 if child.span_start is not None else 512)):
            raise ValueError(f'Invalid child {child.id}')
        if child.span_start is None or child.span_end is None:
            if child.span_start is not None or child.span_end is not None or child.heading_path != parent.heading_path:
                raise ValueError(f'Invalid legacy child {child.id}')
        elif (child.heading_path[:len(parent.heading_path)] != parent.heading_path
              or child.span_end <= child.span_start or child.span_end > len(parent.text)
              or parent.text[child.span_start:child.span_end] != child.text):
            raise ValueError(f'Invalid source span for child {child.id}')
    for parent in parents:
        parent_children = [child for child in children if child.parent_id == parent.id]
        pieces = [child.text for child in parent_children]
        if all(child.span_start is None for child in parent_children):
            if ''.join(''.join(pieces).split()) != ''.join(parent.text.split()):
                raise ValueError(f'Children do not reconstruct parent {parent.id}')
        else:
            headings = {heading for child in parent_children
                        for heading in child.heading_path[len(parent.heading_path):]}
            position = 0
            for child in parent_children:
                if child.span_start is None or child.span_end is None or child.span_start < position:
                    raise ValueError(f'Children do not reconstruct parent {parent.id}')
                gap = parent.text[position:child.span_start]
                if any(line.strip() and line.strip() not in headings for line in gap.splitlines()):
                    raise ValueError(f'Children do not reconstruct parent {parent.id}')
                position = child.span_end
            if parent.text[position:].strip():
                raise ValueError(f'Children do not reconstruct parent {parent.id}')
    return parents, children


def stage(path: Path, version: str, *, collection: str | None = None, parent_store: ParentStore | None = None,
          client: QdrantClient | None = None, model: EmbeddingModel | None = None) -> int:
    if re.fullmatch(r"v[1-9][0-9]*", version) is None:
        raise ValueError("Build version must look like v1 or v2")
    if collection is not None and re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", collection) is None:
        raise ValueError("Invalid collection name")
    parents, children = read_manifests(path)
    manifest = {'schema': 2, 'tokenizer': TOKENIZER_REVISION,
                'parents': [p.model_dump() for p in parents],
                'children': [c.model_dump() for c in children]}
    build = hashlib.sha256(json.dumps(manifest, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':')).encode()).hexdigest()
    name = collection or f'physio_children_{version}_{build}'
    parent_ids = {p.id: str(uuid.uuid5(uuid.NAMESPACE_URL, f'{build}:{p.id}')) for p in parents}
    rows = [ParentRow(id=parent_ids[p.id], build_id=build, book=p.book,
                      source_sha256=p.source_sha256, heading_path=p.heading_path,
                      page_start=p.page_start, page_end=p.page_end, text=p.text) for p in parents]
    payloads = {str(uuid.uuid5(uuid.NAMESPACE_URL, f'{build}:{c.id}')):
                {**c.model_dump(exclude={'id', 'parent_id'}), 'parent_id': parent_ids[c.parent_id],
                 'build_id': build, 'child_id': c.id} for c in children}
    if client is None:
        client = QdrantClient(url=os.environ['QDRANT_URL'], api_key=os.environ.get('QDRANT_API_KEY'))
    if model is None:
        model = CloudflareEmbeddingModel()
    if client.collection_exists(name):
        params = client.get_collection(name).config.params.vectors
        if not isinstance(params, models.VectorParams) or params.size != VECTOR_SIZE or params.distance != models.Distance.COSINE:
            raise ValueError(f'Incompatible staged collection {name}')
    else:
        client.create_collection(name, vectors_config=models.VectorParams(size=VECTOR_SIZE, distance=models.Distance.COSINE))
    existing: dict[str, dict[str, object]] = {}
    offset = None
    while True:
        points, offset = client.scroll(name, limit=256, offset=offset, with_payload=True, with_vectors=False)
        for point in points:
            existing[str(point.id)] = dict(point.payload or {})
        if offset is None:
            break
    if any((pid in payloads and payloads[pid] != payload)
           or (pid not in payloads and (collection is None or not payload.get('source_ids')
               or not payload.get('parent_id') or not payload.get('build_id')
               or payload.get('book') in {parent.book for parent in parents}))
           for pid, payload in existing.items()):
        raise ValueError(f'Conflicting staged collection {name}')
    if parent_store is None:
        parent_store = SupabaseParentStore()
    parent_store.ensure(rows)
    pending = [(pid, child) for pid, child in zip(payloads, children, strict=True) if pid not in existing]
    for start in range(0, len(pending), 16):
        batch = pending[start:start + 16]
        vectors = model.encode([child.embedding_text for _, child in batch], normalize_embeddings=True)
        new_points = [models.PointStruct(id=pid, vector=vector.tolist(), payload=payloads[pid])
                  for (pid, _), vector in zip(batch, vectors, strict=True)]
        client.upsert(name, points=new_points, wait=True, update_mode=models.UpdateMode.INSERT_ONLY)
    stored: dict[str, dict[str, object]] = {}
    offset = None
    while True:
        points, offset = client.scroll(name, limit=256, offset=offset, with_payload=True, with_vectors=False)
        stored.update({str(point.id): dict(point.payload or {}) for point in points})
        if offset is None:
            break
    expected = {**existing, **payloads}
    if stored != expected or client.count(name, exact=True).count != len(expected):
        raise ValueError(f'Incomplete staged collection {name}')
    return len(payloads)
