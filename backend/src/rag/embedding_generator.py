"""Embedding adapter and parent-child ingestion command."""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Protocol

import numpy as np
from numpy.typing import NDArray
from pydantic import BaseModel

from rag.cloudflare_ai import EMBEDDING_MODEL, create_embeddings

EMBED_MODEL = EMBEDDING_MODEL
VECTOR_SIZE = 384
BGE_QUERY_PREFIX = "Represent this sentence for searching relevant passages: "
ACTIVE_COLLECTION = "ragv2"


class EmbeddingModel(Protocol):
    def encode(self, texts: list[str], *, normalize_embeddings: bool) -> NDArray[np.float32]: ...


class CloudflareEmbeddingModel:
    def encode(self, texts: list[str], *, normalize_embeddings: bool) -> NDArray[np.float32]:
        vectors = np.asarray(create_embeddings(texts), dtype=np.float32)
        if vectors.shape != (len(texts), VECTOR_SIZE):
            raise RuntimeError(f"Cloudflare returned embeddings with invalid shape: {vectors.shape}")
        if normalize_embeddings:
            norms = np.linalg.norm(vectors, axis=1, keepdims=True)
            if np.any(norms == 0):
                raise RuntimeError("Cloudflare returned a zero embedding")
            vectors = vectors / norms
        return vectors


class IndexedSection(BaseModel):
    book: str
    section_id: str
    heading_path: list[str]
    text: str
    page_start: int
    page_end: int

    @property
    def embedding_text(self) -> str:
        heading = " > ".join(self.heading_path)
        return f"{heading}\n{self.text}" if heading else self.text


def main() -> None:
    from rag.linked_index import stage

    parser = argparse.ArgumentParser(description="Ingest linked parent-child passages")
    parser.add_argument("path", type=Path, help="Directory containing parents.jsonl and children.jsonl")
    parser.add_argument("--version", default="v2", help="Build version, such as v2")
    parser.add_argument("--collection", required=True, help="Target Qdrant collection")
    args = parser.parse_args()
    count = stage(args.path, args.version, collection=args.collection)
    print(f"Verified {count} child chunks in {args.collection}")


if __name__ == "__main__":
    main()
