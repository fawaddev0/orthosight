"""Opt-in live smoke test of the exercise-plan API with synthetic patients."""

import asyncio
import json
import logging
from time import monotonic

import httpx
from pydantic import BaseModel, Field, ValidationError

from api.main import app
from decision_tree.models import DiagnosisNode
from rag.response_generator import (
    AnswerRequest,
    Exercise,
    PlanResponse,
    Precaution,
    QuestionnaireResponse,
)


class Selection(BaseModel):
    book: str
    rank: int


class Match(BaseModel):
    search: int
    intent: str
    rank: int


class Event(BaseModel):
    event: str
    search: int = 0
    intent: str = ""
    time: float = 0
    candidates: int = 0
    reranked: int = 0
    candidate_bytes: int = 0
    reranked_bytes: int = 0
    selected: int | list[Selection] = 0
    collections: list[str] = Field(default_factory=list)
    origin: str = ""
    decision: str = ""
    matches: list[list[Match]] = Field(default_factory=list)


class Trace(logging.Handler):
    def __init__(self) -> None:
        super().__init__()
        self.events: list[Event] = []

    def emit(self, record: logging.LogRecord) -> None:
        try:
            event = Event.model_validate_json(record.getMessage())
        except ValidationError:
            return
        self.events.append(event)


async def check_case(
    client: httpx.AsyncClient, trace: Trace, slug: str, condition: str, expected_book: str, limitation: str,
) -> list[str]:
    trace.events.clear()
    request = AnswerRequest(
        diagnosis=DiagnosisNode(id=f"live-smoke-{slug}", type="diagnosis", title=condition,
                                primaryDiagnosis=condition, differentials=(), confidenceScore=90),
        patient_history=f"Synthetic patient case. {limitation}",
        rehab_phase="controlled_motion",
        questionnaire=[QuestionnaireResponse(question_id="synthetic-limitation", question="Activity limitation?",
                                             answer=limitation)],
    )
    started = monotonic()
    response = await client.post("/api/exercise-plan", json=request.model_dump(mode="json", by_alias=True))
    duration = monotonic() - started
    starts = [event for event in trace.events if event.event == "rag_search_started"]
    completed = [event for event in trace.events if event.event == "rag_search_completed"]
    selections = [hit for event in completed if isinstance(event.selected, list) for hit in event.selected]
    collections = next(event.collections for event in trace.events if event.event == "rag_retrieval_collections")
    final = next((event for event in trace.events if event.event == "rag_final_context"), None)
    summary = {
        "case": slug, "seconds": round(duration, 2), "http_status": response.status_code,
        "planner": [event.origin for event in trace.events if event.event == "rag_query_plan"],
        "collections": collections,
        "candidates_per_query": [event.candidates for event in completed],
        "reranked_bytes_per_query": [event.reranked_bytes for event in completed],
        "top_per_query": [len(event.selected) for event in completed if isinstance(event.selected, list)],
        "final_chunks": final.selected if final else 0,
        "fallback_or_follow_up": [event.decision for event in trace.events if event.event == "rag_follow_up"],
        "books": sorted({hit.book for hit in selections}),
        "exercises": len(response.json().get("exercises", [])),
        "precautions": len(response.json().get("precautions", [])),
    }
    print(json.dumps(summary), flush=True)
    assert response.status_code == 200, response.text
    plan = PlanResponse.model_validate_json(response.content)
    assert plan.condition_id == request.diagnosis.id and plan.status == "ready" and plan.exercises, summary
    assert duration < 35, summary
    assert summary["planner"] == ["model"], summary
    assert sorted(event.intent for event in starts if event.search <= 3) == ["adjustments", "precautions", "workouts"]
    assert max(event.time for event in starts if event.search <= 3) < min(event.time for event in completed)
    assert 3 <= len(starts) <= 5 and len({event.search for event in starts}) == len(starts), summary
    assert len([event for event in completed if event.search <= 3]) == 3, summary
    for event in completed:
        assert event.candidates == event.reranked and event.candidate_bytes == event.reranked_bytes, summary
        assert isinstance(event.selected, list)
        assert [hit.rank for hit in event.selected] == list(range(1, min(event.candidates, 3) + 1)), summary
    assert final and isinstance(final.selected, int) and final.selected == len(final.matches), summary
    assert 0 < final.selected <= len(selections), summary
    matches = [match for chunk_matches in final.matches for match in chunk_matches]
    assert len({(match.search, match.rank) for match in matches}) == len(matches), summary
    assert {match.intent for match in matches} >= {"workouts", "precautions", "adjustments"}, summary
    assert expected_book in {hit.book for hit in selections}, summary
    items: list[Exercise | Precaution] = [*plan.exercises, *plan.precautions]
    for item in items:
        assert not (item.evidence_quote or item.source_section_id or item.source_book)
        assert item.source_page_start == item.source_page_end == 0
    return collections


async def main() -> None:
    trace = Trace()
    loggers = [logging.getLogger("rag.agentic_retrieval"), logging.getLogger("rag.response_generator")]
    for logger in loggers:
        logger.addHandler(trace)
        logger.setLevel(logging.INFO)
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://localhost") as client:
            elbow = await check_case(client, trace, "elbow", "Lateral elbow tendinopathy", "elbow-1",
                                     "Pain with gripping and no exercise equipment.")
            shoulder = await check_case(client, trace, "shoulder", "Adhesive capsulitis",
                                        "shoulder-1-therapeutic-exercise-carolyn-kisner",
                                        "Limited range of motion and pain with reaching.")
            assert elbow == shoulder, (elbow, shoulder)
    finally:
        for logger in loggers:
            logger.removeHandler(trace)


if __name__ == "__main__":
    asyncio.run(main())
