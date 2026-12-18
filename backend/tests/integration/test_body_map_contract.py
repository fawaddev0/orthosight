"""Verify shared intake cases against the clinical tree and API."""
import hashlib
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from api.main import app
from decision_tree import DecisionTree
from decision_tree.exceptions import InvalidChoiceError
from decision_tree.models import BodyMapNode, PatientProfileNode

ROOT = Path(__file__).resolve().parents[3]
CONTRACT = json.loads((ROOT / 'contracts/body-map/intake-cases.json').read_text())


def hashes() -> dict[Path, str]:
    return {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT / 'data').rglob('*layer*.json')}


def test_intake_contract() -> None:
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
    assert len(cases) == 16
    assert {(c['region'], c['subregion'], c['nodes'][1], c['nodes'][2]) for c in cases} == expected
    client = TestClient(app)
    for case in cases:
        context: dict[str, str | list[str] | bool] = {'existing': True}
        detail = tree.get_next_node(case['nodes'][0], case['region'], patient_context=context)
        assert detail is not None and detail.id == case['nodes'][1]
        profile = tree.get_next_node(detail.id, case['subregion'], patient_context=context)
        assert isinstance(profile, PatientProfileNode) and profile.id == case['nodes'][2]
        side_profile = profile
        assert isinstance(side_profile, PatientProfileNode)
        side_field = next(f for f in side_profile.fields if f.key == 'affectedSide')
        assert side_field.required
        assert {o.value for o in side_field.options} == set(CONTRACT['profileSides'])
        first = client.post('/api/decision-tree', json={'nodeId': case['nodes'][0], 'value': case['region'], 'patientContext': {'existing': True}})
        assert first.status_code == 200
        assert first.json()['nextNode']['id'] == detail.id
        second = client.post('/api/decision-tree', json={'nodeId': detail.id, 'value': case['subregion'], 'patientContext': first.json()['patientContext']})
        assert second.status_code == 200
        assert second.json()['nextNode']['id'] == profile.id
        assert second.json()['patientContext'] == context
        for side in CONTRACT['profileSides']:
            profile_context = context.copy()
            if case['region'] == 'shoulder':
                next_node = tree.get_next_node(profile.id, profile={'mainFeeling': 'stiff', 'onsetType': 'gradual', 'ageGroup': '40_to_65', 'duration': '1_to_3m', 'affectedSide': side, 'nightPain': 'no', 'healthHistory': ['none']}, patient_context=profile_context)
                assert next_node is not None and next_node.id == '0300'
            else:
                next_node = tree.get_next_node(profile.id, profile={'ageGroup': '30_to_39', 'sex': 'prefer_not_to_say', 'affectedSide': side}, patient_context=profile_context)
                assert next_node is not None and next_node.id == '0210'
            assert profile_context['affectedSide'] == side
    for pair in CONTRACT['invalidPairs']:
        context = {}
        detail = tree.get_next_node('0100', pair['region'], patient_context=context)
        assert detail is not None
        with pytest.raises(InvalidChoiceError):
            tree.get_next_node(detail.id, pair['subregion'], patient_context=context)
        response = client.post('/api/decision-tree', json={'nodeId': detail.id, 'value': pair['subregion'], 'patientContext': context})
        assert response.status_code == 422
    assert hashes() == before
