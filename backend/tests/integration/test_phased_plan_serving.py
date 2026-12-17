import json

from decision_tree.models import DiagnosisNode
from rag import agentic_retrieval, cloudflare_ai
from rag.phased_plan import generate_phased_plan
from rag.response_generator import AnswerRequest, QuestionnaireResponse


def test_instability_retrieval_uses_recorded_direction(monkeypatch):
    observed = []
    monkeypatch.setattr(agentic_retrieval, "retrieve_context", lambda condition, *args, **kwargs: observed.append(condition) or [])
    diagnosis = DiagnosisNode(id="4870", type="diagnosis", title="Stability plan",
        clinicalName="Conservative Home Program - Shoulder Instability", primaryDiagnosis="Stability",
        differentials=(), confidenceScore=90)
    for answer in ["Slips forward reaching overhead and back", "Back aches, clunks, or feels unsteady"]:
        generate_phased_plan(AnswerRequest(diagnosis=diagnosis, patient_history="Synthetic",
            questionnaire=[QuestionnaireResponse(question_id="3520", question="Shoulder feeling?", answer=answer)]))
    assert observed == ["Anterior shoulder instability", "Posterior shoulder instability"]


def test_retrieval_uses_only_ragv4_even_with_old_configuration(monkeypatch):
    monkeypatch.setenv("RAG_COLLECTIONS", "ragv2,ragv3")
    assert agentic_retrieval._collections() == ("ragv4",)


def test_referral_result_never_generates_exercises(monkeypatch):
    def unexpected(*args, **kwargs):
        raise AssertionError("Referral must not search for a home program")
    monkeypatch.setattr(agentic_retrieval, "retrieve_context", unexpected)
    request = AnswerRequest(
        diagnosis=DiagnosisNode(id="4910", type="diagnosis", title="Significant tendon tear",
                                clinicalName="Specialist Referral - Suspected Full-Thickness Rotator Cuff Tear",
                                primaryDiagnosis="Specialist evaluation", differentials=(), confidenceScore=90),
        patient_history="Synthetic", questionnaire=[QuestionnaireResponse(
            question_id="q", question="History?", answer="None")])
    assert generate_phased_plan(request).exercises == []


def test_plan_returns_requested_lists(monkeypatch):
    source = agentic_retrieval.ContextChunk(
        section_id="parent", book="book", heading_path=["Phase I"], page_start=1, page_end=1,
        text="Phase I: Pendulum. Avoid pain.", matches=[])
    monkeypatch.setattr(agentic_retrieval, "retrieve_context", lambda *args, **kwargs: [source])
    def generate(system, user, schema, **kwargs):
        assert json.loads(user)["chunks"][0]["text"] == source.text
        return json.dumps({"exercises": ["Pendulum"], "precautions": ["Avoid pain"], "instructions": []})
    monkeypatch.setattr(cloudflare_ai, "generate_json", generate)
    request = AnswerRequest(
        diagnosis=DiagnosisNode(id="test", type="diagnosis", title="Frozen shoulder",
                                primaryDiagnosis="Frozen shoulder", differentials=(), confidenceScore=90),
        patient_history="Synthetic", questionnaire=[QuestionnaireResponse(
            question_id="q", question="History?", answer="None")])
    assert generate_phased_plan(request).model_dump() == {
        "exercises": ["Pendulum"], "precautions": ["Avoid pain"], "instructions": []}


def test_condition_filter_heading_reranking_and_distinct_parents(monkeypatch):
    from time import monotonic
    from unittest.mock import patch

    from qdrant_client import QdrantClient, models

    client = QdrantClient(":memory:")
    client.create_collection("book", vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))
    vector = [1.0] + [0.0] * 383
    points = []
    for index, (heading, parent) in enumerate([
        ("Frozen shoulder", "a"), ("Frozen shoulder", "a"),
        ("Adhesive capsulitis", "b"), ("Elbow pain", "c"),
        ("Frozen shoulder postoperative", "d"),
    ], 1):
        points.append(models.PointStruct(id=index, vector=vector, payload={
            "book": "book", "heading_path": [heading], "text": f"Movement {index}",
            "page_start": 1, "page_end": 1, "parent_id": parent,
        }))
    client.upsert("book", points=points)
    seen = []
    def rerank(query, contexts, **kwargs):
        seen.append((query, contexts))
        return [float(index) for index in range(len(contexts))]
    with patch.object(client, "close"), patch.object(agentic_retrieval, "_qdrant", return_value=client):
        monkeypatch.setattr(cloudflare_ai, "create_embeddings", lambda *args, **kwargs: [vector])
        monkeypatch.setattr(cloudflare_ai, "rerank", rerank)
        result = agentic_retrieval._search("Frozen shoulder", agentic_retrieval.Search(
            1, "workouts", "rehabilitation protocol", "controlled_motion"), ("book",), monotonic() + 10)
    assert seen[0][0] == "Frozen shoulder rehabilitation protocol"
    assert len(seen[0][1]) == 4
    assert all("shoulder" in item.lower() or "capsulitis" in item.lower() for item in seen[0][1])
    assert len({chunk.payload.parent_id for chunk in result.chunks}) == 3
    assert any("postoperative" in chunk.payload.heading_path[0] for chunk in result.chunks)


def test_full_parent_order_and_build_validation():
    from rag.agentic_retrieval import hydrate_parents
    from rag.parent_store import ParentRow

    first = ParentRow(id="first", build_id="build", book="book", source_sha256="hash",
                      heading_path=["Frozen shoulder"], page_start=1, page_end=2,
                      text="Phase II\nBeginning.\nFull parent tail.")
    second = first.model_copy(update={"id": "second", "text": "Another full parent."})
    result = hydrate_parents([("first", "build"), ("second", "build"), ("first", "build")],
                             [second, first], rehab_phase=None)
    assert [item.section_id for item in result] == ["first", "second"]
    assert result[0].text == first.text
    import pytest
    with pytest.raises(RuntimeError, match="build mismatch"):
        hydrate_parents([("first", "wrong")], [first])


def test_postoperative_parent_is_passed_in_full():
    from rag.parent_store import ParentRow
    parent = ParentRow(id="p", build_id="b", book="book", source_sha256="hash",
                       heading_path=["Postoperative protocol"], page_start=1, page_end=2,
                       text="Postoperative care.\nNonoperative exercises follow.")
    result = agentic_retrieval.hydrate_parents([("p", "b")], [parent])
    assert len(result) == 1 and result[0].text == parent.text
