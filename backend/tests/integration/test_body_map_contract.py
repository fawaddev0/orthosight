"""Verify shared intake cases against the clinical tree and API."""
import hashlib
import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

from decision_tree import DecisionTree
from decision_tree.exceptions import InvalidChoiceError
from decision_tree.models import BodyMapNode, PatientProfileNode

ROOT = Path(__file__).resolve().parents[3]
CONTRACT = json.loads((ROOT / 'contracts/body-map/intake-cases.json').read_text())


def hashes() -> dict[Path, str]:
    return {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT / 'data').rglob('*layer*.json')}


def test_intake_contract(api_post: Callable[[str, dict[str, object]], httpx.Response]) -> None:
    before = hashes()
    tree = DecisionTree()
    root = tree.get_root_node()
    assert isinstance(root, BodyMapNode)
    expected = set()
    for region in root.hotspots:
        if region.enabled:
            detail = tree.get_node(region.next_node_id)
            assert isinstance(detail, BodyMapNode)
            expected.update((region.value, spot.value, detail.id, spot.next_node_id) for spot in detail.hotspots)
    cases = CONTRACT['cases']
    assert len(cases) == 26
    assert {(c['region'], c['subregion'], c['nodes'][1], c['nodes'][2]) for c in cases} == expected
    for case in cases:
        context: dict[str, str | list[str] | bool] = {'existing': True}
        detail = tree.get_next_node(case['nodes'][0], case['region'], patient_context=context)
        assert detail is not None and detail.id == case['nodes'][1]
        profile = tree.get_next_node(detail.id, case['subregion'], patient_context=context)
        assert isinstance(profile, PatientProfileNode) and profile.id == case['nodes'][2]
        query = {'neck': '?includeNeck=true', 'upper_back': '?includeUpperBack=true'}.get(case['region'], '')
        first = api_post('/api/decision-tree' + query, {'nodeId': case['nodes'][0], 'value': case['region'], 'patientContext': {'existing': True}})
        assert first.status_code == 200
        assert first.json()['nextNode']['id'] == detail.id
        second = api_post('/api/decision-tree', {'nodeId': detail.id, 'value': case['subregion'], 'patientContext': first.json()['patientContext']})
        assert second.status_code == 200
        assert second.json()['nextNode']['id'] == profile.id
        assert second.json()['patientContext'] == context
        if case['region'] in {'elbow', 'wrist', 'neck', 'upper_back'}:
            expected_fields = {'ageGroup', 'onsetType', 'duration', 'healthHistory'}
            compact_profile: dict[str, str | list[str]] = {
                'ageGroup': {'neck': '18_to_39', 'upper_back': '18_to_44'}.get(case['region'], 'adult'),
                'onsetType': 'gradual',
                'duration': '6_to_12w',
                'healthHistory': ['none'],
            }
            assert {field.key for field in profile.fields} == expected_fields
            response = api_post('/api/decision-tree', {'nodeId': profile.id, 'profile': compact_profile, 'patientContext': context})
            assert response.status_code == 200
            assert response.json()['nextNode']['id'] == {'elbow': 'E100', 'wrist': 'W100', 'neck': 'N100', 'upper_back': 'UB100'}[case['region']]
            assert 'affectedSide' not in response.json()['patientContext']
            continue
        side_field = next(field for field in profile.fields if field.key == 'affectedSide')
        assert side_field.required
        assert {option.value for option in side_field.options} == set(CONTRACT['profileSides'])
        for side in CONTRACT['profileSides']:
            profile_context = context.copy()
            next_node = tree.get_next_node(profile.id, profile={'mainFeeling': 'stiff', 'onsetType': 'gradual', 'ageGroup': '40_to_65', 'duration': '1_to_3m', 'affectedSide': side, 'nightPain': 'no', 'healthHistory': ['none']}, patient_context=profile_context)
            assert next_node is not None and next_node.id == '0300'
            assert profile_context['affectedSide'] == side
    for pair in CONTRACT['invalidPairs']:
        context = {}
        detail = tree.get_next_node('0100', pair['region'], patient_context=context)
        assert detail is not None
        with pytest.raises(InvalidChoiceError):
            tree.get_next_node(detail.id, pair['subregion'], patient_context=context)
        response = api_post('/api/decision-tree', {'nodeId': detail.id, 'value': pair['subregion'], 'patientContext': context})
        assert response.status_code == 422
    assert hashes() == before
