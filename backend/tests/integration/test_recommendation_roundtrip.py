"""Diagnoses returned over HTTP must be valid exercise-plan request payloads."""

import asyncio
from collections.abc import Callable
from typing import cast

import fastapi.routing
import httpx
import pytest
from pydantic import ValidationError

from api import main
from decision_tree.models import DiagnosisNode
from rag.phased_plan import PhasedPlan
from rag.response_generator import AnswerRequest


@pytest.mark.parametrize("node_id", ["4810_mod_low", "4820", "4840", "4870_anterior", "E4810", "W4810"])
@pytest.mark.parametrize("clinical_differentials", [None, ["Alternative diagnosis"]])
def test_diagnosis_http_roundtrip_into_exercise_plan(
    monkeypatch: pytest.MonkeyPatch,
    node_id: str,
    clinical_differentials: list[str] | None,
) -> None:
    observed: list[DiagnosisNode] = []

    def generate(request: AnswerRequest) -> PhasedPlan:
        observed.append(request.diagnosis)
        return PhasedPlan(exercises=[], precautions=[], instructions=[])

    async def inline(target: object, *args: object, **kwargs: object) -> object:
        # Avoid the Python 3.15 TestClient/threadpool hang, as in other API tests.
        return cast(Callable[..., object], target)(*args, **kwargs)

    monkeypatch.setattr(main, "generate_phased_plan", generate)
    monkeypatch.setattr(fastapi.routing, "run_in_threadpool", inline)

    async def check() -> None:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url="http://test") as client:
            decision = await client.post("/api/decision-tree", json={"nodeId": node_id})
            assert decision.status_code == 200
            diagnosis = decision.json()["node"]
            assert isinstance(diagnosis["nextSteps"], list)
            diagnosis["clinicalDifferentials"] = clinical_differentials
            response = await client.post("/api/exercise-plan", json={
                "diagnosis": diagnosis,
                "patient_history": "Synthetic shoulder assessment history",
                "questionnaire": [{"question_id": "q1", "question": "Pain?", "answer": "3"}],
            })
            assert response.status_code == 200, response.text
            assert response.json() == {"exercises": [], "precautions": [], "instructions": []}
            assert len(observed) == 1
            assert observed[0].next_steps == tuple(diagnosis["nextSteps"])
            assert observed[0].clinical_differentials == (
                tuple(clinical_differentials) if clinical_differentials is not None else None
            )

    asyncio.run(check())


@pytest.mark.parametrize("field", ["differentials", "nextSteps", "clinicalDifferentials"])
def test_diagnosis_arrays_still_reject_non_string_items(field: str) -> None:
    diagnosis = main.decision_tree.get_node("4810_mod_low").model_dump(mode="json", by_alias=True)
    diagnosis[field] = [123]
    with pytest.raises(ValidationError, match="valid string"):
        DiagnosisNode.model_validate(diagnosis)
