import json

from decision_tree.models import DiagnosisNode
from rag import agentic_retrieval, cloudflare_ai
from rag.phased_plan import generate_phased_plan
from rag.response_generator import AnswerRequest, QuestionnaireResponse


def test_phased_plan_returns_model_exercises_without_filtering(monkeypatch):
    source = agentic_retrieval.ContextChunk(
        section_id="parent", book="book", heading_path=["Frozen shoulder"], page_start=1, page_end=1,
        text="Phase II\nShoulder shrugs. Avoid pain.", matches=[]
    )
    monkeypatch.setattr(agentic_retrieval, "retrieve_context", lambda *args, **kwargs: [source])
    def generate(system, user, schema, **kwargs):
        assert json.loads(user)["chunks"][0]["text"] == source.text
        return json.dumps({"phases": [{"name": "Phase II", "exercises": [
            {"name": "Shoulder shrugs", "sets": None, "reps": None, "dosage": None,
             "precautions": [], "source_section_id": "parent", "evidence_quote": "Shoulder shrugs."},
            {"name": "Imaginary movement", "sets": None, "reps": None, "dosage": None,
             "precautions": [], "source_section_id": "parent", "evidence_quote": "Shoulder shrugs."}
        ]}]})
    monkeypatch.setattr(cloudflare_ai, "generate_json", generate)
    request = AnswerRequest(
        diagnosis=DiagnosisNode(id="test", type="diagnosis", title="Frozen shoulder",
                                primaryDiagnosis="Frozen shoulder", differentials=(), confidenceScore=90),
        patient_history="Synthetic", questionnaire=[QuestionnaireResponse(
            question_id="q", question="History?", answer="None")])
    result = generate_phased_plan(request)
    assert result.status == "ready"
    assert [item.name for item in result.phases[0].exercises] == ["Shoulder shrugs", "Imaginary movement"]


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
    assert len(seen[0][1]) == 3
    assert all("shoulder" in item.lower() or "capsulitis" in item.lower() for item in seen[0][1])
    assert len({chunk.payload.parent_id for chunk in result.chunks}) == 2


def test_model_phase_and_dosage_are_preserved(monkeypatch):
    source = agentic_retrieval.ContextChunk(
        section_id="source", book="book", heading_path=["Frozen shoulder"], page_start=1, page_end=1,
        text="Criteria for Progression to Phase II\nShoulder shrugs. 3 sets, 8 to 12 reps.", matches=[])
    monkeypatch.setattr(agentic_retrieval, "retrieve_context", lambda *args, **kwargs: [source])
    item = {"name": "Shoulder shrugs", "sets": 3, "reps": "8 to 12", "dosage": "daily",
            "precautions": ["Stop if painful"], "source_section_id": "source",
            "evidence_quote": "Shoulder shrugs. 3 sets, 8 to 12 reps."}
    monkeypatch.setattr(cloudflare_ai, "generate_json", lambda *args, **kwargs:
                        json.dumps({"phases": [{"name": "Phase II", "exercises": [item]}]}))
    request = AnswerRequest(
        diagnosis=DiagnosisNode(id="test", type="diagnosis", title="Frozen shoulder",
                                primaryDiagnosis="Frozen shoulder", differentials=(), confidenceScore=90),
        patient_history="Synthetic", questionnaire=[QuestionnaireResponse(
            question_id="q", question="History?", answer="None")])
    result = generate_phased_plan(request)
    assert result.phases[0].name == "Phase II"
    exercise = result.phases[0].exercises[0]
    assert exercise.sets == 3 and exercise.reps == "8 to 12"
    assert exercise.dosage == "daily" and exercise.precautions == ["Stop if painful"]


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
