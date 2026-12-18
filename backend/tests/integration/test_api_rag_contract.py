"""Exercise-plan HTTP contract, including legacy requests and precautions."""

import pytest
from pydantic import ValidationError

from api import main
from decision_tree.core import DecisionTree
from decision_tree.models import DiagnosisNode
from rag.phased_plan import PhasedPlan
from rag.response_generator import AnswerRequest


def test_exercise_plan_phase_and_precaution_contract(monkeypatch: object) -> None:
    from pytest import MonkeyPatch

    assert isinstance(monkeypatch, MonkeyPatch)
    observed: list[str | None] = []

    def generate(request: AnswerRequest) -> PhasedPlan:
        observed.append(request.rehab_phase)
        return PhasedPlan(exercises=["Stretch"], precautions=["Avoid weights."], instructions=[])

    monkeypatch.setattr(main, "generate_phased_plan", generate)
    diagnosis = DecisionTree().get_node("4810_mod_low")
    assert isinstance(diagnosis, DiagnosisNode)
    payload = {"diagnosis": diagnosis.model_dump(by_alias=True), "patient_history": "Synthetic context",
               "questionnaire": [{"question_id": "q", "question": "Phase?", "answer": "Unknown"}]}
    legacy = main.get_exercise_plan(AnswerRequest.model_validate(payload))
    assert observed == [None]
    assert legacy.precautions == ["Avoid weights."]
    payload["rehab_phase"] = "controlled_motion"
    phased = main.get_exercise_plan(AnswerRequest.model_validate(payload))
    assert phased.exercises == ["Stretch"]
    assert observed[-1] == "controlled_motion"
    payload["rehab_phase"] = "invalid"
    with pytest.raises(ValidationError):
        AnswerRequest.model_validate(payload)
    schemas = main.app.openapi()["components"]["schemas"]
    assert "rehab_phase" in schemas["AnswerRequest"]["properties"]
    assert "precautions" in schemas["PhasedPlan"]["properties"]


def test_http_legacy_and_phase_requests(monkeypatch: object) -> None:
    """Exercise HTTP validation without the Python 3.15 TestClient portal hang."""
    import asyncio

    import fastapi.routing
    import httpx
    from pytest import MonkeyPatch

    assert isinstance(monkeypatch, MonkeyPatch)

    def generate(request: AnswerRequest) -> PhasedPlan:
        return PhasedPlan(exercises=[], precautions=[], instructions=[])

    async def inline(target: object, *args: object, **kwargs: object) -> object:
        from collections.abc import Callable
        from typing import cast

        return cast(Callable[..., object], target)(*args, **kwargs)

    monkeypatch.setattr(main, "generate_phased_plan", generate)
    monkeypatch.setattr(fastapi.routing, "run_in_threadpool", inline)
    diagnosis = DecisionTree().get_node("4810_mod_low")
    assert isinstance(diagnosis, DiagnosisNode)
    payload = {"diagnosis": diagnosis.model_dump(by_alias=True), "patient_history": "Synthetic context",
               "questionnaire": [{"question_id": "q", "question": "Phase?", "answer": "Unknown"}]}

    async def check() -> None:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app), base_url="http://test") as client:
            legacy = await client.post("/api/exercise-plan", json=payload)
            assert legacy.status_code == 200, legacy.text
            assert legacy.json()["exercises"] == []
            payload["rehab_phase"] = "return_to_function"
            assert (await client.post("/api/exercise-plan", json=payload)).status_code == 200
            payload["rehab_phase"] = "invalid"
            assert (await client.post("/api/exercise-plan", json=payload)).status_code == 422

    asyncio.run(check())


def test_exercise_plan_accepts_other_shoulder_diagnosis(monkeypatch: pytest.MonkeyPatch) -> None:
    diagnosis = DecisionTree().get_node('4810_mod_low')
    assert isinstance(diagnosis, DiagnosisNode)
    diagnosis = diagnosis.model_copy(update={'id': 'new-condition', 'clinical_name': 'SLAP lesion'})
    request = AnswerRequest(diagnosis=diagnosis, patient_history='History', questionnaire=[
        {'question_id': 'q', 'question': 'Pain?', 'answer': 'Yes'}
    ])
    monkeypatch.setattr(main, 'generate_phased_plan', lambda value: PhasedPlan(
        exercises=[], precautions=[], instructions=[]
    ))
    assert main.get_exercise_plan(request).exercises == []
