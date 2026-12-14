"""Focused RAG pipeline tests."""

import json
from pathlib import Path

import numpy as np
import pytest
from qdrant_client import QdrantClient, models

from decision_tree.models import DiagnosisNode
from rag.embedding_generator import (
    VECTOR_SIZE,
    IndexedSection,
    collection_name,
    index_sections,
    prepare_sections,
)
from rag.response_generator import AnswerRequest, QuestionnaireResponse, generate_plan
from rag.retriever import (
    RetrievedSection,
    retrieve,
)


def _write_sections(path: Path, rows: list[dict[str, object]]) -> None:
    path.write_text("\n".join(json.dumps(row) for row in rows) + "\n", encoding="utf-8")


def _section(section_id: str, text: str, ready: bool = True) -> dict[str, object]:
    return {
        "book": "shoulder_book",
        "section_id": section_id,
        "heading_path": ["Shoulder", "Exercises"],
        "page_start": 3,
        "page_end": 4,
        "text": text,
        "ready_for_embedding": ready,
        "paragraphs": [],
    }


def test_prepare_sections_includes_review_flagged_sections_without_splitting(tmp_path: Path) -> None:
    path = tmp_path / "sections.jsonl"
    text = "First complete sentence.\n\nSecond complete sentence."
    _write_sections(path, [_section("one", text), _section("two", "Flagged.", False)])

    records = prepare_sections(path, lambda value: len(value.split()), max_tokens=20)

    assert [record.section_id for record in records] == ["one", "two"]
    assert records[0].section_id == "one"
    assert records[0].text == text
    assert records[0].heading_path == ["Shoulder", "Exercises"]
    assert records[0].page_start == 3
    assert records[0].page_end == 4


def test_prepare_sections_rejects_oversized_section_before_indexing(tmp_path: Path) -> None:
    path = tmp_path / "sections.jsonl"
    _write_sections(path, [_section("too-long", "one two three four five six")])

    with pytest.raises(ValueError, match="too-long"):
        prepare_sections(path, lambda value: len(value.split()), max_tokens=4)


class _Tokenizer:
    def encode(self, text: str, *, add_special_tokens: bool) -> list[int]:
        return list(range(len(text.split())))


class _EmbeddingModel:
    tokenizer = _Tokenizer()
    max_seq_length = 8192

    def encode(self, texts: list[str], *, normalize_embeddings: bool) -> np.ndarray:
        vectors = np.zeros((len(texts), VECTOR_SIZE), dtype=np.float32)
        vectors[:, 0] = 1.0
        return vectors


def test_index_complete_section(tmp_path: Path) -> None:
    path = tmp_path / "sections.jsonl"
    original = "First sentence.\n\nSecond sentence."
    _write_sections(path, [_section("one", original)])
    client = QdrantClient(":memory:")

    assert index_sections(path, "v1", model=_EmbeddingModel(), client=client) == 1
    points, _ = client.scroll(collection_name("v1"), with_payload=True)
    assert len(points) == 1
    assert points[0].payload is not None
    assert points[0].payload["text"] == original

def test_index_rejects_model_that_would_truncate_sections(tmp_path: Path) -> None:
    path = tmp_path / "sections.jsonl"
    _write_sections(path, [_section("one", "one two three four five")])
    client = QdrantClient(":memory:")
    model = _EmbeddingModel()
    model.max_seq_length = 4

    with pytest.raises(ValueError, match="4 embedding tokens"):
        index_sections(path, "v1", model=model, client=client)
    assert not client.collection_exists(collection_name("v1"))


class _QueryEmbedder:
    def encode(self, text: str, *, normalize_embeddings: bool) -> np.ndarray:
        vector = np.zeros(VECTOR_SIZE, dtype=np.float32)
        vector[0] = 1.0
        return vector


class _PairTokenizer:
    def encode(self, query: str, passage: str, *, add_special_tokens: bool, truncation: bool) -> list[int]:
        return list(range(len((query + " " + passage).split())))


class _Reranker:
    tokenizer = _PairTokenizer()
    max_length = 8192

    def __init__(self) -> None:
        self.pairs: list[list[str]] = []

    def predict(self, pairs: list[list[str]]) -> np.ndarray:
        self.pairs = pairs
        return np.array([float(pair[1].split("rank ")[-1]) for pair in pairs], dtype=np.float32)


def _parent(number: int, book: str = "book"):
    from rag.parent_store import ParentRow

    return ParentRow(id=f"00000000-0000-0000-0000-{number:012d}", build_id="build",
                     book=book, source_sha256="source", heading_path=["Shoulder"],
                     page_start=10, page_end=12, text=f"Complete parent exercise rank {number}")


class _ParentStore:
    def __init__(self, rows):
        self.rows = rows
        self.requested = []

    def fetch(self, parent_ids):
        self.requested = parent_ids
        return list(reversed(self.rows))


def _linked_client(rows):
    client = QdrantClient(":memory:")
    client.create_collection("physio_rag_new", vectors_config=models.VectorParams(
        size=VECTOR_SIZE, distance=models.Distance.COSINE))
    for number, row in enumerate(rows):
        client.upsert("physio_rag_new", points=[models.PointStruct(
            id=number + 1, vector=[1.0] + [0.0] * (VECTOR_SIZE - 1),
            payload={"parent_id": row.id, "build_id": row.build_id, "text": "child",
                     "heading_path": row.heading_path})])
    return client


def test_retrieve_reranks_sections_across_books() -> None:
    rows = [_parent(1, "guideline"), _parent(2, "new textbook")]
    store = _ParentStore(rows)
    reranker = _Reranker()
    hits = retrieve("rotator cuff", client=_linked_client(rows), embedder=_QueryEmbedder(),
                    reranker=reranker, parent_store=store)
    assert [hit.section.book for hit in hits] == ["new textbook", "guideline"]
    assert all(pair[0] == "rotator cuff" and "Complete parent" in pair[1] for pair in reranker.pairs)
    assert hits[0].section.section_id == rows[1].id
    assert hits[0].section.page_start == 10 and hits[0].section.page_end == 12


@pytest.mark.parametrize(("condition", "expected"), [
    ("Glenohumeral osteoarthritis", [7, 6, 5, 4, 3, 2, 1]),
    ("Shoulder instability", [8, 7, 6, 5, 4, 3, 2, 1]),
])
def test_retrieval_filters_headings_before_parent_fetch_and_reranking(
    condition: str, expected: list[int],
) -> None:
    rows = [_parent(i).model_copy(update={
        "heading_path": ["Chapter 17", "Joint Hypomobility: Nonoperative Management", f"Management {i}"],
    }) for i in range(1, 6)]
    for i, heading in enumerate((
        ["Chapter 17", "Exercise Techniques to Increase Flexibility", "Pendulum Exercises"],
        ["Exercises to Develop and Improve Muscle Performance", "Resisted External Rotation"],
        ["Shoulder Instabilities: Nonoperative Management", "Closed Reduction of Anterior Dislocation"],
        ["Chapter 17", "Glenohumeral Joint Surgery and Postoperative Management", "CLINICAL TIP"],
        ["Postoperative Management", "Rotator Cuff Repair"],
        ["Exercise Techniques to Increase Flexibility", "Pendulum Exercises", "FOCUS ON EVIDENCE"],
    ), start=6):
        rows.append(_parent(i).model_copy(update={"heading_path": heading}))
    by_id = {row.id: row for row in rows}
    store = _ParentStore([])
    def fetch(parent_ids: list[str]):
        store.requested = parent_ids
        return [by_id[parent_id] for parent_id in parent_ids]
    store.fetch = fetch
    reranker = _Reranker()
    hits = retrieve(condition, client=_linked_client(rows), embedder=_QueryEmbedder(),
                    reranker=reranker, parent_store=store)
    assert [int(hit.section.section_id.split("-")[-1]) for hit in hits] == expected
    assert all("Postoperative" not in pair[1] for pair in reranker.pairs)
    assert {rows[8].id, rows[9].id}.isdisjoint(store.requested)


def test_condition_search_excludes_evidence_and_guideline_callouts() -> None:
    rows = [_parent(i).model_copy(update={"heading_path": path}) for i, path in enumerate((
        ["Joint Hypomobility: Nonoperative Management", "Protection Phase"],
        ["Joint Hypomobility: Nonoperative Management", "FOCUS ON EVIDENCE"],
        ["Joint Hypomobility: Nonoperative Management", "The Clinical Practice Guidelines (CPGs) for Shoulder Pain"],
        ["Joint Hypomobility: Nonoperative Management", "CLINICAL TIP"],
    ), 1)]
    store = _ParentStore(rows)
    store.fetch = lambda ids: [row for row in rows if row.id in ids]
    hits = retrieve("Adhesive Capsulitis",
                    client=_linked_client(rows), embedder=_QueryEmbedder(),
                    reranker=_Reranker(), parent_store=store)
    assert [hit.section.section_id for hit in hits] == [rows[3].id, rows[0].id]


def test_plan_includes_six_low_scoring_exercise_sections() -> None:
    exercise = _exercise_hit()
    exercises = [RetrievedSection(section=exercise.section.model_copy(update={
        "section_id": f"exercise-{i}",
    }), score=0.001) for i in range(6)]
    management = RetrievedSection(section=exercise.section.model_copy(update={
        "section_id": "management",
    }), score=0.9)
    generator = _Generator({"exercises": []})
    generate_plan(_answer_request(), retrieve_sections=lambda condition: [management, *exercises],
                  generator=generator)
    ids = {section["section_id"] for section in json.loads(generator.prompt)["evidence"]}
    assert ids == {"management", *(f"exercise-{i}" for i in range(6))}


def test_retrieve_caps_unique_parents_and_queries_48(monkeypatch: pytest.MonkeyPatch) -> None:
    rows = [_parent(number) for number in range(1, 15)]
    client = _linked_client([rows[0], *rows])
    query_points = client.query_points
    limits = []

    def recorded(*args, **kwargs):
        limits.append(kwargs["limit"])
        return query_points(*args, **kwargs)

    monkeypatch.setattr(client, "query_points", recorded)
    store = _ParentStore([])
    store.fetch = lambda parent_ids: [row for row in rows if row.id in parent_ids]
    hits = retrieve("shoulder", client=client, embedder=_QueryEmbedder(),
                    reranker=_Reranker(), parent_store=store)
    assert limits == [48]
    assert len(hits) == 12
    assert len({hit.section.section_id for hit in hits}) == 12


def test_retrieve_empty_does_not_fetch_parents() -> None:
    store = _ParentStore([])
    assert retrieve("shoulder", client=_linked_client([]), embedder=_QueryEmbedder(),
                    reranker=_Reranker(), parent_store=store) == []
    assert store.requested == []


@pytest.mark.parametrize("case", ["missing", "build", "invalid"])
def test_retrieve_rejects_invalid_parent_linkage(case: str) -> None:
    row = _parent(1)
    client = _linked_client([row])
    store = _ParentStore([] if case == "missing" else [row])
    if case == "build":
        store.rows = [row.model_copy(update={"build_id": "other"})]
    if case == "invalid":
        client.set_payload("physio_rag_new", {"parent_id": "bad"}, points=[1])
    with pytest.raises(RuntimeError):
        retrieve("shoulder", client=client, embedder=_QueryEmbedder(),
                 reranker=_Reranker(), parent_store=store)


def test_parent_store_fetch_uses_one_get(monkeypatch: pytest.MonkeyPatch) -> None:
    from urllib.parse import parse_qs, urlparse
    from rag.parent_store import SupabaseParentStore

    rows = [_parent(1), _parent(2)]
    requests = []

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return None

        def read(self):
            return json.dumps([row.model_dump() for row in reversed(rows)]).encode()

    def open_request(request, timeout):
        requests.append(request)
        return Response()

    monkeypatch.setenv("SUPABASE_URL", "https://example.test")
    monkeypatch.setenv("SUPABASE_PRIVATE_KEY", "secret")
    monkeypatch.setattr("rag.parent_store.urlopen", open_request)
    result = SupabaseParentStore().fetch([row.id for row in rows])
    assert result == list(reversed(rows))
    assert len(requests) == 1
    assert requests[0].get_method() == "GET"
    assert urlparse(requests[0].full_url).path == "/rest/v1/rag_context_parents"
    assert parse_qs(urlparse(requests[0].full_url).query)["id"] == [
        "in.(" + ",".join(row.id for row in rows) + ")"]


def test_retrieve_rejects_empty_condition_before_search() -> None:
    with pytest.raises(ValueError, match="diagnosed condition"):
        retrieve("   ")

def test_retrieval_query_uses_condition_only() -> None:
    from rag.retriever import build_retrieval_query
    assert build_retrieval_query("  biceps tendinopathy  ") == "biceps tendinopathy"

class _Generator:
    def __init__(self, response: dict[str, object]) -> None:
        self.response = json.dumps(response)
        self.prompt = ""
        self.system = ""

    def count_tokens(self, system: str, user: str) -> int:
        return len((system + user).split())

    def generate(self, system: str, user: str) -> str:
        self.system = system
        self.prompt = user
        return self.response



def _answer_request(diagnosis_id: str = "4820") -> AnswerRequest:
    diagnosis = DiagnosisNode(
        id=diagnosis_id,
        type="diagnosis",
        title="Rotator cuff tendinopathy",
        primaryDiagnosis="Conservative treatment",
        differentials=(),
        confidenceScore=75,
    )
    return AnswerRequest(
        diagnosis=diagnosis,
        patient_history="Prior right shoulder pain; no surgery.",
        questionnaire=[
            QuestionnaireResponse(question_id="q1", question="Pain duration?", answer="Six weeks"),
            QuestionnaireResponse(question_id="q2", question="Pain with lifting?", answer="Yes"),
        ],
    )


def _exercise_hit() -> RetrievedSection:
    return RetrievedSection(
        section=IndexedSection(
            book="shoulder_rotatory_cuff",
            section_id="exercise-1",
            heading_path=["Rotator cuff", "Exercise"],
            text="Pendulum exercise: move arm gently. Perform 3 sets of 10 repetitions.",
            page_start=8,
            page_end=8,
        ),
        score=0.9,
    )


def test_answer_uses_full_patient_input_and_verified_sets_and_reps() -> None:
    generator = _Generator({"exercises": [{
        "name": "Pendulum exercise",
        "sets": 3,
        "reps": 10,
        "instructions": "move arm gently",
        "source_section_id": "exercise-1",
        "evidence_quote": "Pendulum exercise: move arm gently. Perform 3 sets of 10 repetitions.",
    }]})
    request = _answer_request()

    plan = generate_plan(request, retrieve_sections=lambda condition: [_exercise_hit()], generator=generator)

    assert plan.status == "ready"
    assert [(exercise.sets, exercise.reps) for exercise in plan.exercises] == [(3, 10)]
    assert (plan.exercises[0].source_page_start, plan.exercises[0].source_page_end) == (8, 8)
    assert request.patient_history in generator.prompt
    assert all(response.answer in generator.prompt for response in request.questionnaire)
    assert request.diagnosis.id in generator.prompt


@pytest.mark.parametrize("sets,reps", [(3, 12), (3, None)])
def test_answer_rejects_unsupported_or_missing_dosage(sets: int, reps: int | None) -> None:
    generator = _Generator({"exercises": [{
        "name": "Pendulum exercise",
        "sets": sets,
        "reps": reps,
        "instructions": "move arm gently",
        "source_section_id": "exercise-1",
        "evidence_quote": "Pendulum exercise: move arm gently. Perform 3 sets of 10 repetitions.",
    }]})

    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [_exercise_hit()], generator=generator)

    assert plan.status == "insufficient_evidence"
    assert plan.exercises == []


def test_answer_accepts_arbitrary_diagnosis_id() -> None:
    generator = _Generator({"exercises": []})
    plan = generate_plan(_answer_request("9999"), retrieve_sections=lambda condition: [_exercise_hit()], generator=generator)
    assert plan.condition_id == "9999"

def test_answer_rejects_postoperative_exercise_for_conservative_diagnosis() -> None:
    hit = _exercise_hit()
    postoperative = RetrievedSection(
        section=hit.section.model_copy(update={
            "heading_path": ["Rotator cuff", "Postoperative exercise"],
            "text": "Pendulum exercise: move arm gently. Perform 3 sets of 10 repetitions.",
        }),
        score=hit.score,
    )
    generator = _Generator({"exercises": [{
        "name": "Pendulum exercise",
        "sets": 3,
        "reps": 10,
        "instructions": "move arm gently",
        "source_section_id": "exercise-1",
        "evidence_quote": "Pendulum exercise: move arm gently. Perform 3 sets of 10 repetitions.",
    }]})

    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [postoperative], generator=generator)

    assert plan.status == "insufficient_evidence"
    assert plan.exercises == []
    assert generator.prompt == ""


def test_generator_is_instructed_to_select_condition_relevant_evidence() -> None:
    generator = _Generator({"exercises": []})
    generate_plan(_answer_request(), retrieve_sections=lambda condition: [_exercise_hit()], generator=generator)
    assert "only select exercises applicable to the diagnosed condition" in generator.system.casefold()

def test_answer_accepts_source_supported_exercise_without_prescribed_dosage() -> None:
    hit = _exercise_hit()
    no_dosage = RetrievedSection(
        section=hit.section.model_copy(update={"text": "Rotator cuff pendulum exercise: move arm gently."}),
        score=hit.score,
    )
    generator = _Generator({"exercises": [{
        "name": "Pendulum exercise",
        "sets": None,
        "reps": None,
        "instructions": "",
        "source_section_id": "exercise-1",
        "evidence_quote": "Rotator cuff pendulum exercise: move arm gently.",
    }]})

    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [no_dosage], generator=generator)

    assert plan.status == "ready"
    assert len(plan.exercises) == 1
    assert plan.exercises[0].sets is None
    assert plan.exercises[0].reps is None
    assert "Rotator cuff pendulum exercise" in generator.prompt
    assert "copy the exact exercise name" in generator.system.casefold()
    assert "return each distinct applicable exercise" in generator.system.casefold()


def test_answer_accepts_exercise_name_with_plural_source_wording() -> None:
    quote = "Pendulum exercises without weights can cause gentle shoulder oscillation."
    generator = _Generator({"exercises": [{
        "name": "Pendulum exercise",
        "sets": None,
        "reps": None,
        "instructions": "",
        "source_section_id": "exercise-1",
        "evidence_quote": quote,
    }]})
    hit = RetrievedSection(
        section=_exercise_hit().section.model_copy(update={"text": quote}),
        score=0.9,
    )

    plan = generate_plan(
        _answer_request(),
        retrieve_sections=lambda condition: [hit],
        generator=generator,
    )

    assert plan.status == "ready"
    assert len(plan.exercises) == 1
    assert plan.exercises[0].name == "Pendulum exercise"


def test_answer_requotes_source_when_model_name_is_elsewhere_in_section() -> None:
    source_text = (
        "Pendulum exercises without weights are gentle. "
        "Multiple-angle muscle setting and protected stabilization exercises are initiated."
    )
    generator = _Generator({"exercises": [{
        "name": "Multiple-angle muscle setting",
        "sets": None,
        "reps": None,
        "instructions": "",
        "source_section_id": "exercise-1",
        "evidence_quote": "Pendulum exercises without weights are gentle.",
    }]})
    hit = RetrievedSection(
        section=_exercise_hit().section.model_copy(update={"text": source_text}),
        score=0.9,
    )

    plan = generate_plan(
        _answer_request(),
        retrieve_sections=lambda condition: [hit],
        generator=generator,
    )

    assert plan.status == "ready"
    assert plan.exercises[0].name == "Multiple-angle muscle setting"
    assert "Multiple-angle muscle setting" in plan.exercises[0].evidence_quote
    assert plan.exercises[0].evidence_quote in source_text


def test_answer_deduplicates_pendulum_aliases() -> None:
    first = _exercise_hit()
    second = RetrievedSection(
        section=first.section.model_copy(update={
            "section_id": "exercise-2",
            "text": "Rotator cuff Pendulum (Codman's) exercises use gravity to distract the humerus.",
        }),
        score=0.8,
    )
    generator = _Generator({"exercises": [
        {
            "name": "Pendulum exercises",
            "sets": None,
            "reps": None,
            "instructions": "",
            "source_section_id": "exercise-1",
            "evidence_quote": first.section.text,
        },
        {
            "name": "Pendulum (Codman's) exercises",
            "sets": None,
            "reps": None,
            "instructions": "",
            "source_section_id": "exercise-2",
            "evidence_quote": second.section.text,
        },
    ]})

    plan = generate_plan(
        _answer_request(),
        retrieve_sections=lambda condition: [first, second],
        generator=generator,
    )

    assert plan.status == "ready"
    assert len(plan.exercises) == 1


def test_answer_keeps_source_supported_exercise_when_instructions_are_paraphrased() -> None:
    generator = _Generator({"exercises": [{
        "name": "Pendulum exercise",
        "sets": None,
        "reps": None,
        "instructions": "Gently swing the arm to improve mobility.",
        "source_section_id": "exercise-1",
        "evidence_quote": "Rotator cuff pendulum exercise: move arm gently.",
    }]})
    hit = RetrievedSection(
        section=_exercise_hit().section.model_copy(update={
            "text": "Rotator cuff pendulum exercise: move arm gently.",
        }),
        score=0.9,
    )

    plan = generate_plan(
        _answer_request(),
        retrieve_sections=lambda condition: [hit],
        generator=generator,
    )

    assert plan.status == "ready"
    assert len(plan.exercises) == 1
    assert plan.exercises[0].instructions == ""
    assert plan.exercises[0].evidence_quote == "Rotator cuff pendulum exercise: move arm gently."


def test_answer_prioritizes_home_exercise_evidence_over_background() -> None:
    background_hits = [
        RetrievedSection(
            section=_exercise_hit().section.model_copy(update={
                "section_id": f"background-{index}",
                "heading_path": ["Shoulder", "Adhesive Capsulitis", "Overview"],
                "text": "Adhesive capsulitis causes progressive shoulder stiffness.",
            }),
            score=1.0 - index / 10,
        )
        for index in range(4)
    ]
    exercise_hit = RetrievedSection(
        section=_exercise_hit().section.model_copy(update={
            "section_id": "home-exercise",
            "heading_path": ["Shoulder", "Adhesive Capsulitis", "Exercises"],
            "text": "Adhesive capsulitis: pendulum exercise gently stretches the joint.",
        }),
        score=0.2,
    )
    generator = _Generator({"exercises": []})

    generate_plan(
        _answer_request("4810"),
        retrieve_sections=lambda condition: [*background_hits, exercise_hit],
        generator=generator,
    )

    evidence = json.loads(generator.prompt)["evidence"]
    assert evidence[0]["section_id"] == "home-exercise"


def test_retrieval_query_rejects_blank_condition() -> None:
    from rag.retriever import build_retrieval_query
    with pytest.raises(ValueError, match="diagnosed condition"):
        build_retrieval_query("  ")

@pytest.mark.parametrize(("clinical_name", "title", "condition"), [
    ("Conservative Home Program - Adhesive Capsulitis", "Home Exercise Plan: Frozen Shoulder", "Adhesive Capsulitis"),
    (None, "Conservative Home Exerices Plan: Frozen Shoulder", "Frozen Shoulder"),
    ("Conservative Home Program - Lateral Elbow Tendinopathy (BESS CPG Aligned)",
     "Elbow plan", "Lateral Elbow Tendinopathy"),
    ("Conservative 3-Phase Home Program - Medial Elbow Tendinopathy",
     "Elbow plan", "Medial Elbow Tendinopathy"),
    ("Conservative Home Program - Mild Carpal Tunnel Syndrome (Standard Track)",
     "Wrist plan", "Mild Carpal Tunnel Syndrome"),
    ("Conservative Multimodal Home Program - De Quervain's Tenosynovitis (Standard Track)",
     "Wrist plan", "De Quervain's Tenosynovitis"),
])
def test_plan_searches_once_using_only_the_condition(
    monkeypatch: pytest.MonkeyPatch, clinical_name: str | None, title: str, condition: str,
) -> None:
    from rag import response_generator
    seen: list[str] = []
    def recorded(query: str) -> list[RetrievedSection]:
        seen.append(query)
        shared = _exercise_hit()
        unique = shared.section.model_copy(update={"section_id": "second-section"})
        return [shared, RetrievedSection(section=unique, score=0.8)]
    monkeypatch.setattr(response_generator, "retrieve", recorded)
    request = _answer_request().model_copy(update={
        "diagnosis": _answer_request().diagnosis.model_copy(update={
            "title": title,
            "clinical_name": clinical_name,
        }),
        "rehab_phase": "controlled_motion",
    })
    generator = _Generator({"exercises": []})
    response_generator.generate_plan(request, generator=generator)
    assert seen == [condition]
    prompt = json.loads(generator.prompt)
    assert "rehab_phase" not in prompt
    assert {hit["section_id"] for hit in prompt["evidence"]} == {
        "exercise-1", "second-section",
    }

def test_plan_returns_only_source_supported_precautions() -> None:
    hit = _exercise_hit()
    section = hit.section.model_copy(update={"text": "Rotator cuff. Pendulum exercise: move arm gently. Avoid weights during pendulum exercises."})
    evidence = RetrievedSection(section=section, score=hit.score)
    generator = _Generator({
        "exercises": [{"name": "Pendulum exercise", "sets": None, "reps": None,
                       "instructions": "", "source_section_id": "exercise-1",
                       "evidence_quote": "Pendulum exercise: move arm gently."}],
        "precautions": [
            {"text": "Avoid weights during pendulum exercises.", "source_section_id": "exercise-1",
             "evidence_quote": "Avoid weights during pendulum exercises."},
            {"text": "Use weights during pendulum exercises.", "source_section_id": "exercise-1",
             "evidence_quote": "Avoid weights during pendulum exercises."},
            {"text": "Avoid weights during pendulum exercises.", "source_section_id": "unknown",
             "evidence_quote": "Avoid weights during pendulum exercises."},
        ],
    })
    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [evidence], generator=generator)
    assert len(plan.precautions) == 1
    precaution = plan.precautions[0]
    assert precaution.text == "Avoid weights during pendulum exercises."
    assert precaution.source_section_id == "exercise-1"
    assert precaution.source_book == "shoulder_rotatory_cuff"
    assert precaution.evidence_quote == precaution.text


def test_legacy_plan_response_has_empty_precautions() -> None:
    from rag.response_generator import PlanResponse

    response = PlanResponse(condition_id="4810", status="insufficient_evidence", exercises=[])
    assert response.precautions == []


def test_passive_joint_mobilization_is_not_returned_as_home_exercise() -> None:
    hit = _exercise_hit()
    section = hit.section.model_copy(update={"text": "Rotator cuff. Passive joint mobilization techniques. Stretch grades (grade III sustained or grade III and IV oscillation) are used."})
    evidence = RetrievedSection(section=section, score=hit.score)
    generator = _Generator({"exercises": [{"name": "Passive joint mobilization techniques", "sets": None,
        "reps": None, "instructions": "", "source_section_id": "exercise-1",
        "evidence_quote": "Passive joint mobilization techniques."}]})
    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [evidence], generator=generator)
    assert plan.status == "insufficient_evidence"
    assert plan.exercises == []


def test_self_mobilization_remains_eligible() -> None:
    hit = _exercise_hit()
    section = hit.section.model_copy(update={"text": "Rotator cuff. Self-mobilization: gently shift body weight."})
    evidence = RetrievedSection(section=section, score=hit.score)
    generator = _Generator({"exercises": [{"name": "Self-mobilization", "sets": None,
        "reps": None, "instructions": "", "source_section_id": "exercise-1",
        "evidence_quote": "Self-mobilization: gently shift body weight."}]})
    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [evidence], generator=generator)
    assert plan.status == "ready"


def test_supported_precaution_survives_when_no_exercise_is_supported() -> None:
    hit = _exercise_hit()
    section = hit.section.model_copy(update={"text": "Rotator cuff. Avoid weights during pendulum exercises."})
    evidence = RetrievedSection(section=section, score=hit.score)
    generator = _Generator({"exercises": [], "precautions": [{
        "text": "Avoid weights during pendulum exercises.", "source_section_id": "exercise-1",
        "evidence_quote": "Avoid weights during pendulum exercises."
    }]})
    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [evidence], generator=generator)
    assert plan.status == "insufficient_evidence"
    assert len(plan.precautions) == 1


def test_aaos_repetitions_label_supports_verified_dosage() -> None:
    hit = _exercise_hit()
    source = '1. Pendulum exercise\nRepetitions\n2 sets of 10\nTip Move gently.'
    hit = RetrievedSection(section=hit.section.model_copy(update={'text': source}), score=hit.score)
    generator = _Generator({'exercises': [{
        'name': 'Pendulum exercise', 'sets': 2, 'reps': 10,
        'instructions': '', 'source_section_id': 'exercise-1',
        'evidence_quote': '1. Pendulum exercise\nRepetitions\n2 sets of 10',
    }]})
    plan = generate_plan(_answer_request(), retrieve_sections=lambda condition: [hit], generator=generator)
    assert plan.status == 'ready'
    assert plan.exercises[0].sets == 2 and plan.exercises[0].reps == 10


def test_arbitrary_condition_retrieves_all_books_without_patient_history(monkeypatch: pytest.MonkeyPatch) -> None:
    from rag import response_generator

    seen: list[str] = []

    def recorded(condition: str) -> list[RetrievedSection]:
        seen.append(condition)
        return [_exercise_hit()]

    monkeypatch.setattr(response_generator, 'retrieve', recorded)
    request = _answer_request('arbitrary').model_copy(update={
        'diagnosis': _answer_request().diagnosis.model_copy(update={
            'id': 'arbitrary', 'clinical_name': 'Glenohumeral osteoarthritis',
        }),
        'rehab_phase': 'controlled_motion',
        'patient_history': 'A private patient history.',
    })
    generator = _Generator({'exercises': []})
    generate_plan(request, generator=generator)
    assert seen == ['Glenohumeral osteoarthritis']
    assert request.patient_history in generator.prompt
    assert 'rehab_phase' not in json.loads(generator.prompt)


def test_retrieve_accepts_new_textbook_and_unlisted_condition() -> None:
    row = _parent(1, "New Textbook")
    hits = retrieve("Glenohumeral osteoarthritis", client=_linked_client([row]),
                    embedder=_QueryEmbedder(), reranker=_Reranker(), parent_store=_ParentStore([row]))
    assert [hit.section.book for hit in hits] == ["New Textbook"]


def test_serialized_screening_remains_structured_in_generation_prompt() -> None:
    from rag.response_generator import _prompt

    history = [{'question_id': '0200:age', 'question': 'Age?', 'answer': '40–60'}]
    request = _answer_request().model_copy(update={'patient_history': json.dumps(history)})
    payload = json.loads(_prompt(request, [_exercise_hit()]))
    assert payload['patient_history'] == history
    assert payload['questionnaire'] == [record.model_dump() for record in request.questionnaire]
