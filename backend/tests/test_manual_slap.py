"""Manual SLAP recommendation at the API boundary."""

import pytest

from api import main
from decision_tree import DecisionTree
from decision_tree.models import DiagnosisNode
from rag.response_generator import AnswerRequest, Exercise, PlanResponse


def request(node_id: str, phase: str | None = None) -> AnswerRequest:
    diagnosis = DecisionTree().get_node(node_id)
    assert isinstance(diagnosis, DiagnosisNode)
    return AnswerRequest.model_validate({
        'diagnosis': diagnosis.model_dump(by_alias=True),
        'patient_history': 'Synthetic history',
        'questionnaire': [{'question_id': 'q', 'question': 'Pain?', 'answer': 'Mild'}],
        'rehab_phase': phase,
    })


def test_slap_gets_manual_exercise_when_retrieval_is_empty(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, 'generate_plan', lambda value: PlanResponse(
        condition_id=value.diagnosis.id, status='insufficient_evidence', exercises=[]
    ))
    plan = main.get_exercise_plan(request('4860'))
    assert plan.status == 'ready'
    assert [item.name for item in plan.exercises] == ['Crossover Arm Stretch']
    assert plan.exercises[0].source_book == 'AAOS Shoulder Conditioning 2026'


def test_other_conditions_and_protection_phase_are_unchanged(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, 'generate_plan', lambda value: PlanResponse(
        condition_id=value.diagnosis.id, status='insufficient_evidence', exercises=[]
    ))
    assert main.get_exercise_plan(request('4820')).status == 'insufficient_evidence'
    assert main.get_exercise_plan(request('4810')).status == 'insufficient_evidence'
    assert main.get_exercise_plan(request('4860', 'protection')).status == 'insufficient_evidence'


def test_no_duplicate_and_at_most_six_exercises(monkeypatch: pytest.MonkeyPatch) -> None:
    exercise = Exercise(name='Crossover Arm Stretch', sets=None, reps=None, instructions='',
                        source_section_id='existing', source_book='book', source_page_start=1,
                        source_page_end=1, evidence_quote='Crossover Arm Stretch')
    original = PlanResponse(condition_id='4860', status='ready', exercises=[exercise])
    monkeypatch.setattr(main, 'generate_plan', lambda value: original)
    assert main.get_exercise_plan(request('4860')).exercises == [exercise]
    other = [exercise.model_copy(update={'name': f'exercise {number}'}) for number in range(6)]
    monkeypatch.setattr(main, 'generate_plan', lambda value: original.model_copy(update={'exercises': other}))
    result = main.get_exercise_plan(request('4860'))
    assert len(result.exercises) == 6
    assert result.exercises[-1].name == 'Crossover Arm Stretch'
