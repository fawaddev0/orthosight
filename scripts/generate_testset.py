"""Materialize Codex-authored candidate questions from a read-only Qdrant snapshot.

No model is called. Run with the backend environment activated and, optionally,
--snapshot PATH pointing to a JSON export of Qdrant records. Without --snapshot,
this script scrolls the configured physio_v3 collection without vectors.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from collections import Counter
from pathlib import Path
from typing import Literal
from uuid import UUID

from dotenv import load_dotenv
from pydantic import BaseModel, ConfigDict, TypeAdapter
from qdrant_client import QdrantClient
from qdrant_client.grpc import PointId

ROOT = Path(__file__).resolve().parent.parent
COLLECTION = "physio_v3"


class Payload(BaseModel):
    model_config = ConfigDict(extra="ignore")
    text: str


class Record(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    payload: Payload


class Candidate(BaseModel):
    condition: str
    layer: int
    question: str
    ground_truth_answer: str
    reference_chunk_ids: list[str]
    query_type: Literal["single-hop", "multi-hop", "unanswerable"]


class Source(BaseModel):
    id: str
    sha256: str
    condition: str
    layer: int


class Candidates(BaseModel):
    rows: list[Candidate]
    sampled_chunks: list[Source]


def load_records(snapshot: Path | None) -> list[Record]:
    if snapshot is not None:
        return TypeAdapter(list[Record]).validate_json(snapshot.read_text())
    load_dotenv(ROOT / "backend" / ".env")
    client = QdrantClient(url=os.environ["QDRANT_URL"], api_key=os.environ.get("QDRANT_API_KEY"), timeout=60, check_compatibility=False)
    records: list[Record] = []
    offset: str | int | UUID | PointId | None = None
    while True:
        page, offset = client.scroll(COLLECTION, offset=offset, limit=500, with_payload=True, with_vectors=False)
        records.extend(Record.model_validate(point.model_dump()) for point in page)
        if offset is None:
            return records


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--snapshot", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "reports" / "testset_raw.json")
    args = parser.parse_args()
    candidates = Candidates.model_validate_json((ROOT / "scripts" / "testset_candidates.json").read_text())
    records = {record.id: record for record in load_records(args.snapshot)}
    counts = Counter(row.query_type for row in candidates.rows)
    if counts != {"single-hop": 25, "multi-hop": 15, "unanswerable": 10}:
        raise ValueError(f"Unexpected row distribution: {counts}")
    sample = {source.id: source for source in candidates.sampled_chunks}
    if not 40 <= len(sample) <= 50 or len(sample) != len(candidates.sampled_chunks):
        raise ValueError("Sample must contain 40–50 distinct source chunks")
    for source in sample.values():
        if source.id not in records:
            raise ValueError(f"Sampled source missing: {source.id}")
        digest = hashlib.sha256(records[source.id].payload.text.encode()).hexdigest()
        if digest != source.sha256:
            raise ValueError(f"Sampled source changed: {source.id}")
    output: list[dict[str, str | int | list[str]]] = []
    for number, row in enumerate(candidates.rows, start=1):
        expected = {"single-hop": 1, "multi-hop": 2, "unanswerable": 0}[row.query_type]
        if len(set(row.reference_chunk_ids)) != expected or len(row.reference_chunk_ids) != expected:
            raise ValueError(f"Wrong reference count for row {number}")
        if not set(row.reference_chunk_ids).issubset(sample):
            raise ValueError(f"Reference outside sample in row {number}")
        output.append({"id": f"Q{number:03d}", "query_type": row.query_type, "condition": row.condition,
                       "layer": row.layer, "question": row.question, "ground_truth_answer": row.ground_truth_answer,
                       "reference_chunk_ids": row.reference_chunk_ids,
                       "reference_texts": [records[source_id].payload.text for source_id in row.reference_chunk_ids]})
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")
    print(f"Wrote {len(output)} candidates from {len(sample)} sampled chunks to {args.output}")
    print("Unanswerable status and semantic grounding require independent audit; no absence proof is implied.")


if __name__ == "__main__":
    main()
