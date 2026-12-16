"""Manual SLAP recommendation at the API boundary."""

import pytest

from api import main
from decision_tree import DecisionTree
from decision_tree.models import DiagnosisNode
from rag.response_generator import AnswerRequest
from rag.phased_plan import ExercisePhase, PhasedExercise, PhasedPlan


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
    monkeypatch.setattr(main, 'generate_phased_plan', lambda value: PhasedPlan(
        condition_id=value.diagnosis.id, status='insufficient_evidence', phases=[]
    ))
    plan = main.get_exercise_plan(request('4860'))
    assert plan.status == 'ready'
    assert [item.name for phase in plan.phases for item in phase.exercises] == ['Crossover Arm Stretch']
    assert plan.phases[0].exercises[0].source_section_id.startswith('AAOS')


def test_other_conditions_and_protection_phase_are_unchanged(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, 'generate_phased_plan', lambda value: PhasedPlan(
        condition_id=value.diagnosis.id, status='insufficient_evidence', phases=[]
    ))
    assert main.get_exercise_plan(request('4820')).status == 'insufficient_evidence'
    assert main.get_exercise_plan(request('4810')).status == 'insufficient_evidence'
    assert main.get_exercise_plan(request('4860', 'protection')).status == 'insufficient_evidence'


def test_no_duplicate_and_at_most_six_exercises(monkeypatch: pytest.MonkeyPatch) -> None:
    exercise = PhasedExercise(name='Crossover Arm Stretch', sets=None, reps=None,
                              source_section_id='existing', evidence_quote='Crossover Arm Stretch')
    original = PhasedPlan(condition_id='4860', status='ready', phases=[
        ExercisePhase(name='Phase II', exercises=[exercise])])
    monkeypatch.setattr(main, 'generate_phased_plan', lambda value: original)
    result = main.get_exercise_plan(request('4860'))
    assert [item.name for phase in result.phases for item in phase.exercises] == ['Crossover Arm Stretch']
    other = exercise.model_copy(update={'name': 'Other stretch'})
    monkeypatch.setattr(main, 'generate_phased_plan', lambda value: original.model_copy(
        update={'phases': [ExercisePhase(name='Phase II', exercises=[other])]}))
    result = main.get_exercise_plan(request('4860'))
    assert [item.name for phase in result.phases for item in phase.exercises] == ['Other stretch', 'Crossover Arm Stretch']
