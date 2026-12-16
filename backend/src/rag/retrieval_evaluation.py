"""Evaluate reranked retrieval against a frozen, independently judged corpus."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import subprocess
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, model_validator
from qdrant_client import QdrantClient
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from rag.cloudflare_ai import RERANKER_MODEL
from rag.embedding_generator import BGE_QUERY_PREFIX, EMBED_MODEL
from rag.parent_store import ParentRow, SupabaseParentStore
from rag.retriever import (
    CANDIDATE_LIMIT,
    QDRANT_SEARCH_LIMIT,
    ParentLink,
    ParentStore,
    RetrievedSection,
    retrieve,
)


class PreflightError(RuntimeError):
    """The frozen corpus does not match the answer key."""


class RelevantParent(BaseModel):
    parent_id: UUID
    pdf_pages: list[int] = Field(min_length=1)
    reason: str = Field(min_length=1)


class EvaluationCase(BaseModel):
    case_id: str = Field(min_length=1)
    query: str = Field(min_length=1)
    cohort: Literal["submitted_condition", "submitted_variant", "out_of_domain", "fabricated"]
    status: Literal["answerable", "ingestion_gap", "no_evidence", "uncertain"]
    review_coverage: Literal["complete", "partial"]
    relevant_parents: list[RelevantParent]

    @model_validator(mode="after")
    def validate_judgments(self) -> EvaluationCase:
        ids = [str(parent.parent_id) for parent in self.relevant_parents]
        if len(set(ids)) != len(ids):
            raise ValueError("Duplicate relevant parent")
        if self.status in {"answerable", "ingestion_gap"} and not ids:
            raise ValueError("Expected relevant parents for positive case")
        if self.status == "no_evidence" and ids:
            raise ValueError("Negative case has relevant parents")
        if self.status in {"answerable", "no_evidence"} and self.review_coverage != "complete":
            raise ValueError("Complete review required")
        return self


class AnswerKey(BaseModel):
    schema_version: Literal[1]
    k: Literal[5]
    source_pdf_sha256: str
    fixture_sha256: str
    qdrant_collection: str = Field(min_length=1)
    build_id: str = Field(min_length=1)
    cases: list[EvaluationCase] = Field(min_length=1)


class FixtureCase(BaseModel):
    id: str
    query: str
    cohort: str


class Fixture(BaseModel):
    cases: list[FixtureCase]


class SnapshotStore:
    def __init__(self, parents: dict[str, ParentRow]) -> None:
        self.parents = parents

    def fetch(self, parent_ids: list[str]) -> list[ParentRow]:
        return [self.parents[parent_id] for parent_id in parent_ids]


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate_key(key_path: Path, fixture_path: Path, pdf_path: Path) -> AnswerKey:
    key = AnswerKey.model_validate_json(key_path.read_bytes())
    fixture = Fixture.model_validate_json(fixture_path.read_bytes())
    if sha256(fixture_path) != key.fixture_sha256 or sha256(pdf_path) != key.source_pdf_sha256:
        raise ValueError("Source or fixture checksum does not match answer key")
    cases = {case.case_id: (case.query, case.cohort) for case in key.cases}
    expected = {case.id: (case.query, case.cohort) for case in fixture.cases}
    if len(cases) != len(key.cases) or len(expected) != len(fixture.cases) or cases != expected:
        raise ValueError("Answer key cases do not match fixture")
    return key


def preflight(
    client: QdrantClient, store: ParentStore, key: AnswerKey
) -> tuple[str, dict[str, ParentRow], int]:
    aliases = {alias.alias_name: alias.collection_name for alias in client.get_aliases().aliases}
    collection = aliases.get(key.qdrant_collection, key.qdrant_collection)
    if not client.collection_exists(collection):
        raise PreflightError("Frozen collection does not exist")
    expected_count = client.count(collection, exact=True).count
    offset = None
    point_count = 0
    parent_ids: set[str] = set()
    while True:
        points, next_offset = client.scroll(
            collection, limit=256, offset=offset,
            with_payload=["parent_id", "build_id"], with_vectors=False,
        )
        point_count += len(points)
        for point in points:
            link = ParentLink.model_validate(point.payload or {})
            if link.build_id != key.build_id:
                raise PreflightError("Collection contains a different build")
            parent_ids.add(str(link.parent_id))
        if next_offset is None:
            break
        if next_offset == offset:
            raise PreflightError("Collection scroll did not advance")
        offset = next_offset
    if not point_count or point_count != expected_count:
        raise PreflightError("Collection point count changed or is empty")
    gold = {str(p.parent_id) for case in key.cases for p in case.relevant_parents}
    if not gold <= parent_ids:
        raise PreflightError("Answer key contains parents missing from collection")
    parents: dict[str, ParentRow] = {}
    ids = sorted(parent_ids)
    for start in range(0, len(ids), 100):
        batch = ids[start:start + 100]
        rows = store.fetch(batch)
        if {row.id for row in rows} != set(batch) or len(rows) != len(batch):
            raise PreflightError("Parent response differs from collection links")
        for row in rows:
            if row.build_id != key.build_id or row.source_sha256 != key.source_pdf_sha256:
                raise PreflightError("Parent has a different source or build")
            parents[row.id] = row
    return collection, parents, point_count


def score(gold: set[str], ranked_ids: list[str]) -> dict[str, float]:
    if not gold:
        raise ValueError("Cannot score without relevant parents")
    relevant_ranks = [rank for rank, value in enumerate(ranked_ids[:5], 1) if value in gold]
    found = len(relevant_ranks)
    return {
        "precision_at_5": found / 5,
        "recall_at_5_judged_indexed": found / len(gold),
        "hit_at_5": float(bool(found)),
        "reciprocal_rank_at_5": 1 / relevant_ranks[0] if relevant_ranks else 0.0,
    }


def run_case(case: EvaluationCase, hits: list[RetrievedSection], corpus: set[str]) -> dict[str, object]:
    ranked = [hit.section.section_id for hit in hits]
    if len(set(ranked)) != len(ranked) or not set(ranked) <= corpus:
        raise ValueError("Retrieved parents are duplicated or outside frozen corpus")
    if any(not math.isfinite(hit.score) for hit in hits):
        raise ValueError("Retrieved score is not finite")
    gold = {str(parent.parent_id) for parent in case.relevant_parents}
    top = ranked[:5]
    metrics = score(gold, ranked) if case.status in {"answerable", "ingestion_gap"} and gold else None
    return {
        "case_id": case.case_id,
        "query": case.query,
        "cohort": case.cohort,
        "status": case.status,
        "review_coverage": case.review_coverage,
        "expected_ids": sorted(gold),
        "ranked": [
            {"rank": i, "parent_id": hit.section.section_id, "score": hit.score,
             "relevant": hit.section.section_id in gold}
            for i, hit in enumerate(hits, 1)
        ],
        "hits": [parent_id for parent_id in top if parent_id in gold],
        "missed_ids": sorted(gold - set(top)),
        "missed_below_five": sorted((gold - set(top)) & set(ranked[5:])),
        "missed_outside_returned_candidates": sorted(gold - set(ranked)),
        "metrics": metrics,
        "error": None,
    }


def summarize(
    cases: list[dict[str, object]], key: AnswerKey, status: str = "ingestion_gap",
) -> dict[str, object]:
    cohorts: dict[str, object] = {}
    for cohort in ("submitted_condition", "submitted_variant", "out_of_domain", "fabricated"):
        selected = [row for row in cases if row["cohort"] == cohort and row["status"] == status and row["metrics"] is not None]
        values = [row["metrics"] for row in selected]
        metrics: dict[str, float] | None = None
        if values:
            score_rows = [value for value in values if isinstance(value, dict)]
            metrics = {
                name: sum(float(row[name]) for row in score_rows) / len(score_rows)
                for name in ("precision_at_5", "recall_at_5_judged_indexed", "hit_at_5", "reciprocal_rank_at_5")
            }
        cohorts[cohort] = {
            "total_count": sum(case.cohort == cohort for case in key.cases),
            "eligible_count": len(selected),
            "metrics": metrics,
        }
    eligible = sum(row["status"] == status and row["metrics"] is not None for row in cases)
    overall_rows = [row["metrics"] for row in cases if row["status"] == status and isinstance(row["metrics"], dict)]
    overall = None
    if overall_rows:
        overall = {
            name: sum(float(row[name]) for row in overall_rows) / len(overall_rows)
            for name in ("precision_at_5", "recall_at_5_judged_indexed", "hit_at_5", "reciprocal_rank_at_5")
        }
    return {"eligible_count": eligible, "metrics": overall, "cohorts": cohorts}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--validate-only", action="store_true")
    mode.add_argument("--run-live", action="store_true")
    parser.add_argument("--answer-key", required=True, type=Path)
    parser.add_argument("--fixture", required=True, type=Path)
    parser.add_argument("--pdf", required=True, type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.run_live and args.output is None:
        parser.error("--output is required with --run-live")
    key = validate_key(args.answer_key, args.fixture, args.pdf)
    counts = {status: sum(case.status == status for case in key.cases)
              for status in ("answerable", "ingestion_gap", "no_evidence", "uncertain")}
    if args.validate_only:
        print(json.dumps({"cases": len(key.cases), "statuses": counts}))
        return 0
    if args.output.exists():
        raise FileExistsError("Report already exists")
    answer_key_sha256 = sha256(args.answer_key)
    started = datetime.now(UTC).isoformat()
    client = QdrantClient(url=os.environ["QDRANT_URL"], api_key=os.environ.get("QDRANT_API_KEY"), timeout=30)
    collection, parents, point_count = preflight(client, SupabaseParentStore(), key)
    snapshot = SnapshotStore(parents)
    rows: list[dict[str, object]] = []
    errors = 0
    for case in key.cases:
        try:
            hits = retrieve(case.query, client=client, parent_store=snapshot, collection=collection)
            rows.append(run_case(case, hits, set(parents)))
        except (RuntimeError, ValueError, OSError, KeyError, ResponseHandlingException, UnexpectedResponse) as exc:
            errors += 1
            rows.append({
                "case_id": case.case_id, "query": case.query, "cohort": case.cohort,
                "status": case.status, "review_coverage": case.review_coverage,
                "expected_ids": sorted(str(p.parent_id) for p in case.relevant_parents),
                "ranked": [], "hits": [], "missed_ids": [], "metrics": None,
                "error": type(exc).__name__,
            })
    revision = subprocess.run(
        ["git", "rev-parse", "HEAD"], check=True, capture_output=True, text=True
    ).stdout.strip()
    report: dict[str, object] = {
        "k": 5,
        "run_status": "incomplete" if errors else "complete",
        "started_at": started, "finished_at": datetime.now(UTC).isoformat(),
        "code_revision": revision,
        "evaluator_sha256": sha256(Path(__file__)),
        "retriever_sha256": sha256(Path(__file__).with_name("retriever.py")),
        "answer_key_sha256": answer_key_sha256, "fixture_sha256": key.fixture_sha256,
        "source_pdf_sha256": key.source_pdf_sha256,
        "collection_alias": key.qdrant_collection, "physical_collection": collection,
        "build_id": key.build_id, "point_count": point_count, "parent_count": len(parents),
        "embedding_model": EMBED_MODEL, "embedding_prefix": BGE_QUERY_PREFIX,
        "reranker_model": RERANKER_MODEL, "search_limit": QDRANT_SEARCH_LIMIT,
        "candidate_limit": CANDIDATE_LIMIT, "error_count": errors,
        "official": summarize(rows, key, status="answerable"),
        "diagnostic": summarize(rows, key), "cases": rows,
    }
    with args.output.open("x", encoding="utf-8") as output:
        json.dump(report, output, ensure_ascii=False, indent=2, allow_nan=False)
        output.write("\n")
    print(json.dumps({"run_status": report["run_status"], "error_count": errors, "output": str(args.output)}))
    return 1 if errors else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except PreflightError as exc:
        print(f"Preflight failed: {exc}")
        raise SystemExit(1) from None
    except (RuntimeError, ValueError, OSError, KeyError, ResponseHandlingException, UnexpectedResponse) as exc:
        print(f"Evaluation stopped before completion ({type(exc).__name__}).")
        raise SystemExit(1) from None
