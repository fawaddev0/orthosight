"""Regression checks for the frozen retrieval evaluation."""

import json
from pathlib import Path
from uuid import uuid4

import numpy as np
import pytest
from qdrant_client import QdrantClient, models

from rag.embedding_generator import IndexedSection
from rag.parent_store import ParentRow
from rag.retrieval_evaluation import (
    AnswerKey,
    EvaluationCase,
    PreflightError,
    preflight,
    run_case,
    score,
    summarize,
    validate_key,
)
from rag.retriever import RetrievedSection, retrieve


def test_score_ranks_and_empty_slots() -> None:
    assert score({"b", "e", "z"}, ["x", "b", "x2", "x3", "e", "z"]) == {
        "precision_at_5": 0.4,
        "recall_at_5_judged_indexed": 2 / 3,
        "hit_at_5": 1.0,
        "reciprocal_rank_at_5": 0.5,
    }
    assert score({"a"}, ["x", "x2", "x3", "x4", "x5", "a"])["hit_at_5"] == 0
    assert score({"a"}, ["a"])["precision_at_5"] == 0.2
    assert score({"a"}, [])["reciprocal_rank_at_5"] == 0
    with pytest.raises(ValueError):
        score(set(), [])


def case(parent_id: str, status: str = "ingestion_gap") -> EvaluationCase:
    return EvaluationCase.model_validate({
        "case_id": "RET-01", "query": "Frozen shoulder", "cohort": "submitted_condition",
        "status": status, "review_coverage": "complete",
        "relevant_parents": [{"parent_id": parent_id, "pdf_pages": [7], "reason": "source"}]
        if status != "no_evidence" else [],
    })


def hit(parent_id: str, value: float = 1.0) -> RetrievedSection:
    return RetrievedSection(
        section=IndexedSection(book="book", section_id=parent_id, heading_path=["heading"],
                               page_start=7, page_end=7, text="text"),
        score=value,
    )


def test_case_metrics_and_failures() -> None:
    parent_id = str(uuid4())
    item = case(parent_id)
    result = run_case(item, [hit(parent_id)], {parent_id})
    assert result["hits"] == [parent_id]
    assert result["missed_ids"] == []
    assert run_case(case(parent_id, "no_evidence"), [hit(parent_id)], {parent_id})["metrics"] is None
    with pytest.raises(ValueError):
        run_case(item, [hit(parent_id), hit(parent_id)], {parent_id})
    with pytest.raises(ValueError):
        run_case(item, [hit(parent_id, float("nan"))], {parent_id})
    with pytest.raises(ValueError):
        run_case(item, [hit(parent_id)], set())


def test_summary_excludes_negatives_and_failed_queries() -> None:
    parent_id = str(uuid4())
    item = case(parent_id)
    key = AnswerKey.model_validate({
        "schema_version": 1, "k": 5, "source_pdf_sha256": "source", "fixture_sha256": "fixture",
        "qdrant_collection": "alias", "build_id": "build", "cases": [item.model_dump()],
    })
    successful = run_case(item, [hit(parent_id)], {parent_id})
    result = summarize([successful], key)
    assert result["eligible_count"] == 1
    failed = dict(successful, metrics=None, error="RuntimeError")
    assert summarize([failed], key)["eligible_count"] == 0


class Store:
    def __init__(self, rows: list[ParentRow]) -> None:
        self.rows = rows

    def fetch(self, parent_ids: list[str]) -> list[ParentRow]:
        return [row for row in self.rows if row.id in parent_ids]


def test_preflight_pins_alias_and_rejects_mixed_corpus() -> None:
    parent_id = str(uuid4())
    client = QdrantClient(":memory:")
    client.create_collection("physical", vectors_config=models.VectorParams(size=2, distance=models.Distance.COSINE))
    client.update_collection_aliases([
        models.CreateAliasOperation(create_alias=models.CreateAlias(collection_name="physical", alias_name="alias"))
    ])
    client.upsert("physical", [models.PointStruct(
        id=str(uuid4()), vector=[1.0, 0.0], payload={"parent_id": parent_id, "build_id": "build"}
    )])
    key = AnswerKey.model_validate({
        "schema_version": 1, "k": 5, "source_pdf_sha256": "source", "fixture_sha256": "fixture",
        "qdrant_collection": "alias", "build_id": "build", "cases": [case(parent_id).model_dump()],
    })
    row = ParentRow(id=parent_id, build_id="build", book="book", source_sha256="source",
                    heading_path=["heading"], page_start=7, page_end=7, text="source")
    physical, parents, count = preflight(client, Store([row]), key)
    assert physical == "physical" and count == 1 and list(parents) == [parent_id]
    with pytest.raises(PreflightError, match="source or build"):
        preflight(client, Store([row.model_copy(update={"source_sha256": "other"})]), key)
    with pytest.raises(PreflightError, match="different build"):
        preflight(client, Store([row]), key.model_copy(update={"build_id": "other"}))
    other_key = key.model_copy(update={"cases": [case(str(uuid4()))]})
    with pytest.raises(PreflightError, match="missing"):
        preflight(client, Store([row]), other_key)


def test_validate_current_key_and_hash_mismatch(tmp_path: Path) -> None:
    root = Path(__file__).resolve().parents[2]
    base = root / "plans/rag/retriever-evaluation"
    pdf = root / "sources/rag/shoulder-1-therapeutic-exercise-carolyn-kisner.pdf"
    key_path = base / "answer_key.json"
    fixture_path = base / "retriever_eval_kisner_ch17_condition_only.json"
    key = validate_key(key_path, fixture_path, pdf)
    assert len(key.cases) == 22
    tampered = json.loads(key_path.read_text())
    tampered["fixture_sha256"] = "wrong"
    changed = tmp_path / "key.json"
    changed.write_text(json.dumps(tampered))
    with pytest.raises(ValueError, match="checksum"):
        validate_key(changed, fixture_path, pdf)


def test_retrieve_uses_preflighted_collection() -> None:
    parent_id = str(uuid4())
    row = ParentRow(id=parent_id, build_id="build", book="book", source_sha256="source",
                    heading_path=["heading"], page_start=7, page_end=7, text="source")
    client = QdrantClient(":memory:")
    client.create_collection("pinned", vectors_config=models.VectorParams(size=2, distance=models.Distance.COSINE))
    client.upsert("pinned", [models.PointStruct(
        id=str(uuid4()), vector=[1.0, 0.0], payload={"parent_id": parent_id, "build_id": "build"}
    )])

    class Embedder:
        def encode(self, text: str, *, normalize_embeddings: bool) -> np.ndarray:
            return np.array([1.0, 0.0], dtype=np.float32)

    class Reranker:
        def predict(self, pairs: list[list[str]]) -> np.ndarray:
            return np.array([1.0] * len(pairs), dtype=np.float32)

    hits = retrieve("Frozen shoulder", client=client, embedder=Embedder(), reranker=Reranker(),
                    parent_store=Store([row]), collection="pinned")
    assert [hit.section.section_id for hit in hits] == [parent_id]
