import pytest

from decision_tree.core import DecisionTree, evaluate_step


@pytest.mark.parametrize('diagnosis,condition,home', [
    ('3984', 'anterior', '4870_anterior'),
    ('3982', 'posterior', '4870_posterior'),
])
@pytest.mark.parametrize('answer', ['never', 'once_checked', 'once_unchecked', 'multiple'])
@pytest.mark.parametrize('intake', [{}, {'ageGroup': 'under_40', 'onsetType': 'sudden_trauma'}])
def test_dislocation_and_exercise_routing(diagnosis: str, condition: str, home: str, answer: str, intake: dict[str, str]) -> None:
    tree = DecisionTree()
    state: dict[str, str | list[str] | bool] = dict(intake)
    assert evaluate_step(tree, diagnosis, session_state=state).id == '4710'
    assert state['shoulderCondition'] == condition
    node = evaluate_step(tree, '4710', answer=answer, session_state=state)
    if answer in ('once_unchecked', 'multiple'):
        assert node.id == '4920'
        return
    assert node.id == '4700'
    profile = {'irritabilityLevel': 'low', 'pacingTrack': 'standard', 'escalation': 'no'}
    assert evaluate_step(tree, '4700', profile=profile, session_state=state).id == home
    assert evaluate_step(tree, '4700', profile=profile | {'escalation': 'yes'}, session_state=state).id == '4920'
