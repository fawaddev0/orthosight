from itertools import product

import pytest

from decision_tree.core import DecisionTree, evaluate_step


def context(**updates: str | list[str]) -> dict[str, str | list[str] | bool]:
    result: dict[str, str | list[str] | bool] = {
        'painSubRegion': 'outer_arm', 'mainFeeling': 'stiff', 'onsetType': 'gradual',
        'ageGroup': '40_to_65', 'duration': '1_to_3m', 'healthHistory': ['none'],
    }
    result.update(updates)
    return result


def step(tree: DecisionTree, node: str, answer: str, ctx: dict[str, str | list[str] | bool]) -> str:
    result = evaluate_step(tree, node, answer=answer, session_state=ctx)
    assert result is not None
    return result.id


def test_stiff_track_and_joint_feel() -> None:
    tree = DecisionTree()
    ctx = context()
    assert step(tree, '3000', '1', ctx) == '3100'
    assert step(tree, '3100', '1', ctx) == '3150'
    assert evaluate_step(tree, '3150', profile={'handBehindBack':'limited','jointFeel':'grinding'}, session_state=ctx).id == '4750'
    assert evaluate_step(tree, '3150', profile={'handBehindBack':'similar','jointFeel':'smooth'}, session_state=ctx).id == '4100'
    assert step(tree, '3000', '2', ctx) == '3950'
    assert step(tree, '3000', '3', ctx) == '3950'
    assert step(tree, '3000', '3', context(painSubRegion='front_shoulder')) == '3700'
    assert step(tree, '3100', '2', ctx) == '3950'
    assert step(tree, '3100', '2', context(healthHistory=['prior_surgery'])) == '3150'


@pytest.mark.parametrize(('history', 'age', 'duration', 'target'), [
    (['prior_dislocation'], '40_to_65', '1_to_3m', '3990'),
    (['prior_surgery', 'high_cholesterol'], '40_to_65', '1_to_3m', '3990'),
    (['prior_dislocation', 'diabetes'], 'over_65', 'over_9m', '3910'),
    (['none'], 'over_65', '3_to_9m', '3990'),
    (['none'], 'over_65', 'over_9m', '3990'),
    (['high_cholesterol'], 'over_65', 'over_9m', '3910'),
    (['thyroid'], 'over_65', 'over_9m', '3910'),
    (['none'], '40_to_65', 'over_9m', '3910'),
])
def test_smooth_stiffness_routes_by_history(history: list[str], age: str, duration: str, target: str) -> None:
    ctx = context(healthHistory=history, ageGroup=age, duration=duration)
    assert evaluate_step(DecisionTree(), '3150', profile={'handBehindBack':'limited','jointFeel':'smooth'}, session_state=ctx).id == ('4750' if target == '3990' else '4100')


def test_top_track_and_dco_context() -> None:
    tree = DecisionTree()
    ctx = context(ageGroup='under_40', healthHistory=['heavy_pushing_or_overhead'])
    assert step(tree, '3500', '1', ctx) == '3510'
    assert step(tree, '3500', '2', ctx) == '3950'
    assert step(tree, '3510', '2', ctx) == '3150'
    assert step(tree, '3510', '1', ctx) == '4500'
    assert ctx['possibleDCO'] is True
    assert evaluate_step(tree, '4500', profile={'irritabilityLevel':'low','pacingTrack':'standard','escalation':'no'}, session_state=ctx).id == '4840'
    assert step(tree, '3510', '1', context(onsetType='sudden_trauma', ageGroup='under_40', healthHistory=['heavy_pushing_or_overhead'])) == '3955'
    assert step(tree, '3510', '1', context()) == '4500'


def test_stability_paths_are_physio_first_when_multidirectional() -> None:
    tree = DecisionTree()
    assert step(tree, '3700', '1', context()) == '4710'
    assert step(tree, '3700', '2', context()) == '4710'
    for onset, history in product(['gradual', 'sudden_trauma'], [['none'], ['prior_dislocation']]):
        assert step(tree, '3700', '3', context(onsetType=onset, healthHistory=history)) == '3950'
    assert step(tree, '3700', '4', context()) == '3950'
