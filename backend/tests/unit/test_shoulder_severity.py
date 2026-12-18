from itertools import product

import pytest

from decision_tree.core import DecisionTree, evaluate_step
from decision_tree.exceptions import InvalidChoiceError
from decision_tree.models import PatientProfileNode


@pytest.mark.parametrize(('diagnosis', 'entry', 'condition', 'outcome'), [
    ('3910', '4100', 'frozen', '4810_mod_low'),
    ('3990', '4750', 'ghoa', '4850'),
    ('3960', '4500', 'ac', '4840'),
    ('3961', '4500', 'ac', '4840'),
    ('3984', '4700', 'anterior', '4870_anterior'),
    ('3982', '4700', 'posterior', '4870_posterior'),
])
def test_severity_flow(diagnosis: str, entry: str, condition: str, outcome: str) -> None:
    tree = DecisionTree()
    for irritability, pacing in product(['low', 'moderate', 'high'], ['standard', 'calm_first']):
        ctx: dict[str, str | list[str] | bool] = {}
        assert evaluate_step(tree, diagnosis, session_state=ctx).id == ('4710' if entry == '4700' else entry)
        if entry == '4700':
            assert evaluate_step(tree, '4710', answer='never', session_state=ctx).id == entry
        assert ctx['shoulderCondition'] == condition
        assert isinstance(tree.get_node(entry), PatientProfileNode)
        expected = '4810_high' if condition == 'frozen' and irritability == 'high' else outcome
        payload = {'irritabilityLevel': irritability, 'pacingTrack': pacing, 'escalation': 'no'}
        assert evaluate_step(tree, entry, profile=payload, session_state=ctx).id == expected
        assert evaluate_step(tree, entry, profile=payload | {'escalation': 'yes'}, session_state=ctx).id == '4920'
        assert ctx['irritabilityLevel'] == irritability and ctx['pacingTrack'] == pacing
        if diagnosis == '3961':
            assert ctx['possibleDCO'] is True
    ctx = {}
    evaluate_step(tree, diagnosis, session_state=ctx)
    assert evaluate_step(tree, entry, profile={'irritabilityLevel': 'severe_unable'}, session_state=ctx).id == '4920'
    assert 'pacingTrack' not in ctx
    with pytest.raises(InvalidChoiceError):
        evaluate_step(tree, entry, profile={'irritabilityLevel': 'invalid'}, session_state=ctx)


def test_full_layer_has_no_questionnaire_nodes_or_dashes() -> None:
    tree = DecisionTree()
    layer = tree.get_layer('4')
    assert all(node.type != 'questionnaire_eval' for node in layer.nodes.values())
    assert not any(mark in layer.model_dump_json() for mark in ('—', '–'))
