import json
from contextlib import closing
from time import monotonic
from unittest.mock import patch

from qdrant_client import QdrantClient, models

from decision_tree.models import DiagnosisNode
from rag import agentic_retrieval as rag
from rag import cloudflare_ai, response_generator


def test_reranker_sees_middle_and_rejects_weak_and_postoperative_chunks() -> None:
    vector = [1.0] + [0.0] * 383
    texts = {"Treatment": "a" * 250 + " Pendulum exercise. " + "b" * 250,
             "Background": "Other condition.", "After Total Elbow Replacement": "Surgery protocol."}
    with closing(QdrantClient(":memory:")) as client:
        client.create_collection("book", vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))
        client.upsert("book", [models.PointStruct(id=i, vector=vector, payload={"book": "book", "page_start": 1,
            "page_end": 1, "heading_path": [heading], "text": body})
            for i, (heading, body) in enumerate(texts.items())])

        def scores(query: str, contexts: list[str], *, deadline: float) -> list[float]:
            assert len(contexts) == 2
            return [0.8 if "Pendulum exercise" in content else 0.001 for content in contexts]

        with patch.object(client, "close"), patch.object(rag, "_qdrant", return_value=client), \
             patch.object(cloudflare_ai, "create_embeddings", return_value=[vector]), \
             patch.object(cloudflare_ai, "rerank", side_effect=scores):
            result = rag._search("Frozen shoulder", rag.Search(1, "workouts", "exercises"), ("book",), monotonic() + 10)

    assert [chunk.payload.heading_path for chunk in result.chunks] == [["Treatment"]]


def test_follow_up_rejects_reordered_query_with_generic_extra_word() -> None:
    prior = rag.Search(1, "workouts", "carpal tunnel syndrome home exercise program controlled motion phase")
    with patch.object(cloudflare_ai, "generate_json", return_value=(
        '{"intent":"workouts","terms":"carpal tunnel syndrome controlled motion phase home exercise program exercises"}'
    )):
        assert rag._next_search({"condition": "carpal tunnel syndrome"}, [prior], [], monotonic() + 10) is None


def test_medial_epicondylitis_queries_use_book_terms_without_a_planner_call() -> None:
    clinical = {"condition": "Medial Humeral Epicondylitis (Golfer’s Elbow)",
                "rehab_phase": "controlled_motion", "limitations": []}
    with patch.object(cloudflare_ai, "generate_json", side_effect=AssertionError("Planner was called")):
        searches = rag._initial(clinical, monotonic() + 10)
    assert [s.intent for s in searches] == ["workouts", "precautions", "adjustments"]
    assert "combined exercise programs" in searches[0].terms
    assert "flexor" in searches[2].terms
    assert all("golfer" not in s.terms.casefold() for s in searches)


def test_wrist_retrieval_excludes_wrong_diagnosis_and_unverified_protocol() -> None:
    vector = [1.0] + [0.0] * 383
    headings = [["Scaphoid Fractures", "Rehabilitation"], ["Carpal Tunnel Syndrome", "Surgical Treatment"],
                ["Carpal Tunnel Syndrome", "Rehabilitation Protocol 7.1"],
                ["Carpal Tunnel Syndrome", "Nonoperative Management"]]
    with closing(QdrantClient(":memory:")) as client:
        client.create_collection("book", vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))
        client.upsert("book", [models.PointStruct(id=i, vector=vector, payload={"book": "book", "page_start": 1,
            "page_end": 1, "heading_path": heading, "text": f"Passage {i}."})
            for i, heading in enumerate(headings)])
        with patch.object(client, "close"), patch.object(rag, "_qdrant", return_value=client), \
             patch.object(cloudflare_ai, "create_embeddings", return_value=[vector]), \
             patch.object(cloudflare_ai, "rerank", side_effect=lambda query, contexts, **kwargs: [0.9] * len(contexts)):
            result = rag._search("Carpal tunnel syndrome", rag.Search(1, "workouts", "exercises"),
                                 ("book",), monotonic() + 10)

    assert [chunk.payload.heading_path for chunk in result.chunks] == [headings[-1]]


def test_agentic_contract_requires_nonblank_instructions() -> None:
    schema = response_generator.AgenticExerciseProposal.model_json_schema()
    assert "instructions" in schema["required"]
    assert schema["properties"]["instructions"]["minLength"] == 1


def test_agentic_plan_keeps_named_movement_and_drops_source_backed_category() -> None:
    request = response_generator.AnswerRequest(
        diagnosis=DiagnosisNode(id="test", type="diagnosis", title="Synthetic diagnosis",
                                primaryDiagnosis="Synthetic diagnosis", differentials=(), confidenceScore=90),
        patient_history="Synthetic", questionnaire=[response_generator.QuestionnaireResponse(
            question_id="1", question="Activity limitation?", answer="Not specified")],
    )
    broad_quote = "Resistance exercises. Start with a light weight."
    named_quote = "Pendulum exercise. Move the arm gently."
    long_quote = named_quote + " Background information about this movement." * 20
    chunk = rag.ContextChunk(section_id="source", book="book", heading_path=["Treatment"],
                             page_start=1, page_end=1, text=f"{broad_quote} {long_quote}", matches=[])
    proposals = [{"name": name, "instructions": instructions, "source_section_id": "source", "evidence_quote": quote}
                 for name, instructions, quote in [
                     ("Resistance exercises", "Start with a light weight.", broad_quote),
                     ("Pendulum exercise", "Move the arm gently.", long_quote),
                 ]]
    with patch.object(rag, "retrieve_context", return_value=[chunk]), \
         patch.object(cloudflare_ai, "generate_json", return_value=json.dumps({"exercises": proposals, "precautions": []})):
        plan = response_generator.generate_plan(request)

    assert [exercise.name for exercise in plan.exercises] == ["Pendulum exercise"]
    assert plan.exercises[0].evidence_quote == named_quote
