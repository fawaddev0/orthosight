"""Retrieve complete book sections for supported conservative diagnoses."""

from __future__ import annotations

import json
import logging
import os
import re
from dataclasses import dataclass
from functools import lru_cache
from typing import Literal, Protocol
from uuid import UUID

import numpy as np
from numpy.typing import NDArray
from pydantic import BaseModel, Field, TypeAdapter, ValidationError
from qdrant_client import QdrantClient, models
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from rag.cloudflare_ai import RERANKER_MODEL
from rag.cloudflare_ai import rerank as cloudflare_rerank
from rag.embedding_generator import (
    ACTIVE_COLLECTION,
    BGE_QUERY_PREFIX,
    EMBED_MODEL,
    CloudflareEmbeddingModel,
    IndexedSection,
)
from rag.parent_store import ParentRow, SupabaseParentStore
from rag.text_boundaries import is_bounded_callout

logger = logging.getLogger(__name__)
RERANK_MODEL = RERANKER_MODEL
CANDIDATE_LIMIT = 12
QDRANT_SEARCH_LIMIT = 48
RESULT_LIMIT = 4
MANAGEMENT_RESULT_LIMIT = 4
EXERCISE_TOPIC = "rehabilitation exercises pendulum wand stretching isometric strengthening"
PRECAUTIONS_TOPIC = "nonoperative exercise precautions pain during stretching"
ADJUSTMENTS_TOPIC = "exercise modifications symptom irritability pain tolerance"
RETRIEVAL_TOPICS = (EXERCISE_TOPIC, PRECAUTIONS_TOPIC, ADJUSTMENTS_TOPIC)
EXERCISE_HEADINGS = ("Exercise Techniques", "Exercises to Develop")
MANAGEMENT_HEADING = "Nonoperative Management"
POSTOPERATIVE_HEADING = "Postoperative Management"
DISLOCATION_HEADING = "Closed Reduction of"
DISLOCATION_CONDITION = re.compile(r"\b(?:dislocations?|instabilit(?:y|ies))\b", re.IGNORECASE)
HEADING_PATH = TypeAdapter(list[str])
RehabPhase = Literal["protection", "controlled_motion", "return_to_function"]


def build_retrieval_query(condition: str) -> str:
    query = condition.strip()
    if not query:
        raise ValueError("A diagnosed condition is required")
    return query


def _heading_filter(client: QdrantClient, collection: str, query: str) -> tuple[models.Filter, int]:
    normalized_query = query.casefold()
    exercise_only = normalized_query.endswith(f" {EXERCISE_TOPIC}")
    management_only = normalized_query.endswith((f" {PRECAUTIONS_TOPIC}", f" {ADJUSTMENTS_TOPIC}"))
    dislocation_allowed = bool(DISLOCATION_CONDITION.search(query))
    exercise_prefixes = tuple(prefix.casefold() for prefix in EXERCISE_HEADINGS)
    ids: list[models.ExtendedPointId] = []
    offset: models.ExtendedPointId | None = None
    # Existing Cloud collections lack a heading index. Read only that payload
    # field and give Qdrant the eligible IDs before it runs vector search.
    while True:
        points, next_offset = client.scroll(
            collection, offset=offset, limit=512, with_payload=["heading_path"], with_vectors=False,
        )
        for point in points:
            headings = [heading.strip().casefold() for heading in
                        HEADING_PATH.validate_python((point.payload or {}).get("heading_path", []))]
            if any(POSTOPERATIVE_HEADING.casefold() in heading for heading in headings):
                continue
            if not dislocation_allowed and any(heading.startswith(DISLOCATION_HEADING.casefold())
                                               for heading in headings):
                continue
            if exercise_only:
                if any(is_bounded_callout(heading) for heading in headings):
                    continue
                if not any(heading.startswith(exercise_prefixes) for heading in headings):
                    continue
            if management_only and not any(MANAGEMENT_HEADING.casefold() in heading for heading in headings):
                continue
            ids.append(point.id)
        if next_offset is None:
            break
        if next_offset == offset:
            raise RuntimeError("Qdrant heading scroll did not advance")
        offset = next_offset
    return models.Filter(must=[models.HasIdCondition(has_id=ids)]), (
        MANAGEMENT_RESULT_LIMIT if management_only else CANDIDATE_LIMIT
    )


class QueryEmbedder(Protocol):
    def encode(self, text: str, *, normalize_embeddings: bool) -> NDArray[np.float32]: ...


class Reranker(Protocol):
    def predict(self, pairs: list[list[str]]) -> NDArray[np.float32]: ...


class CloudflareQueryEmbedder:
    def __init__(self) -> None:
        self.model = CloudflareEmbeddingModel()

    def encode(self, text: str, *, normalize_embeddings: bool) -> NDArray[np.float32]:
        vectors = self.model.encode([text], normalize_embeddings=normalize_embeddings)
        return np.asarray(vectors[0], dtype=np.float32)


class CloudflareReranker:
    def predict(self, pairs: list[list[str]]) -> NDArray[np.float32]:
        if any(len(pair) != 2 for pair in pairs):
            raise ValueError("Each reranker input must contain a query and passage")
        if not pairs:
            return np.empty(0, dtype=np.float32)
        query = pairs[0][0]
        if any(pair[0] != query for pair in pairs):
            raise ValueError("Cloudflare reranker batch must use one query")
        return np.asarray(cloudflare_rerank(query, [pair[1] for pair in pairs]), dtype=np.float32)


@dataclass(frozen=True)
class RetrievedSection:
    section: IndexedSection
    score: float


@lru_cache(maxsize=1)
def _load_embedder() -> QueryEmbedder:
    return CloudflareQueryEmbedder()


@lru_cache(maxsize=1)
def _load_reranker() -> Reranker:
    return CloudflareReranker()


class ParentLink(BaseModel):
    parent_id: UUID
    build_id: str = Field(min_length=1)


class ParentStore(Protocol):
    def fetch(self, parent_ids: list[str]) -> list[ParentRow]: ...


def retrieve(
    condition: str,
    *,
    client: QdrantClient | None = None,
    embedder: QueryEmbedder | None = None,
    reranker: Reranker | None = None,
    parent_store: ParentStore | None = None,
    collection: str = ACTIVE_COLLECTION,
) -> list[RetrievedSection]:
    """Search by final diagnosis and return reranked candidates for safety filtering."""
    query = build_retrieval_query(condition)
    if client is None:
        client = QdrantClient(url=os.environ["QDRANT_URL"], api_key=os.environ.get("QDRANT_API_KEY"), timeout=30)
    heading_filter, result_limit = _heading_filter(client, collection, query)
    if embedder is None:
        embedder = _load_embedder()

    vector = embedder.encode(BGE_QUERY_PREFIX + query, normalize_embeddings=True).tolist()
    logger.info("%s", json.dumps({
        "event": "rag_retrieval_started",
        "condition": query,
        "collection": collection,
        "query": query,
        "embedding_model": EMBED_MODEL,
        "query_embedding_count": 1,
        "query_vector_dimensions": len(vector),
        "qdrant_vector_payload_requested": False,
        "qdrant_limit": QDRANT_SEARCH_LIMIT,
    }, separators=(",", ":")))
    for attempt in range(2):
        try:
            points = client.query_points(
                collection,
                query=vector,
                query_filter=heading_filter,
                limit=QDRANT_SEARCH_LIMIT,
                with_payload=True,
                timeout=30,
            ).points
            break
        except ResponseHandlingException:
            if attempt:
                raise
        except UnexpectedResponse as exc:
            if attempt or exc.status_code is None or (exc.status_code != 429 and exc.status_code < 500):
                raise
    else:
        raise RuntimeError("Qdrant retry failed")
    logger.info("%s", json.dumps({
        "event": "rag_qdrant_candidates_fetched",
        "condition": query,
        "collection": collection,
        "point_count": len(points),
    }, separators=(",", ":")))
    links: dict[str, str] = {}
    for point in points:
        try:
            link = ParentLink.model_validate(point.payload or {})
        except ValidationError as exc:
            raise RuntimeError("Invalid Qdrant parent link") from exc
        parent_id = str(link.parent_id)
        if parent_id in links and links[parent_id] != link.build_id:
            raise RuntimeError("Conflicting Qdrant parent builds")
        links[parent_id] = link.build_id
        if len(links) == CANDIDATE_LIMIT:
            break
    if not links:
        return []
    if parent_store is None:
        parent_store = SupabaseParentStore()
    parents = parent_store.fetch(list(links))
    parents_by_id = {parent.id: parent for parent in parents}
    if len(parents) != len(links) or set(parents_by_id) != set(links):
        raise RuntimeError("Supabase parent response does not match requested IDs")
    sections: list[IndexedSection] = []
    for parent_id, build_id in links.items():
        parent = parents_by_id[parent_id]
        if parent.build_id != build_id:
            raise RuntimeError("Supabase parent build does not match Qdrant")
        sections.append(IndexedSection(
            book=parent.book,
            section_id=parent.id,
            heading_path=parent.heading_path,
            text=parent.text,
            page_start=parent.page_start,
            page_end=parent.page_end,
        ))
    if reranker is None:
        reranker = _load_reranker()
    pairs = [[query, section.embedding_text] for section in sections]
    scores = reranker.predict(pairs)
    ranked = sorted(
        (RetrievedSection(section=section, score=float(score)) for section, score in zip(sections, scores, strict=True)),
        key=lambda hit: hit.score,
        reverse=True,
    )
    logger.info("%s", json.dumps({
        "event": "rag_sections_reranked",
        "condition": query,
        "candidate_count": len(sections),
        "reranker_model": RERANK_MODEL,
        "sections": [
            {
                "section_id": hit.section.section_id,
                "book": hit.section.book,
                "page_start": hit.section.page_start,
                "page_end": hit.section.page_end,
                "score": round(hit.score, 4),
            }
            for hit in ranked[:result_limit]
        ],
    }, separators=(",", ":")))
    return ranked[:result_limit]
