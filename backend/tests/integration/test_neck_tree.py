"""Neck assessment safety, handoff and terminal-path coverage."""
import json
import shutil
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

from api.main import app
from decision_tree import DecisionTree
from decision_tree.exceptions import InvalidTreeError
from decision_tree.models import Handoff
from pydantic import ValidationError


def test_neck_safety_and_symptom_paths(api_post: Callable[[str, dict[str, object]], httpx.Response]) -> None:
    context = {'primaryRegion': 'neck', 'ageGroup': 'adult', 'painSubRegion': 'back_neck'}
    for flags, target in [(['N101'], 'N999'), (['N102'], 'N999'), (['N103'], 'N999'), (['N104'], 'N999'), (['N105'], 'N998'), (['N106'], 'N998'), (['N105', 'N103'], 'N999'), (['N103', 'N105'], 'N999')]:
        response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': flags, 'patientContext': context})
        assert response.status_code == 200
        assert response.json()['nextNode']['id'] == target
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': [], 'patientContext': {'primaryRegion': 'neck', 'ageGroup': 'under_18', 'painSubRegion': 'back_neck'}})
    assert response.json()['nextNode']['id'] == 'N998'
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': [], 'patientContext': {**context, 'painSubRegion': 'unclear_neck'}})
    assert response.json()['nextNode']['id'] == 'N998'
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': [], 'patientContext': context})
    assert response.json()['nextNode']['id'] == 'N300'
    for answer, target in [('local', 'N310'), ('arm', 'N320'), ('head', 'N330'), ('injury', 'N340'), ('unclear', 'N350')]:
        result = api_post('/api/decision-tree', {'nodeId': 'N300', 'value': answer, 'patientContext': context})
        assert result.status_code == 200
        assert result.json()['nextNode']['id'] == target
        assert result.json()['nextNode']['type'] == 'info'


def test_neck_handoff_schema_and_graph(tmp_path: Path) -> None:
    tree = DecisionTree()
    assert tree.get_layer('neck_1').root_node_id == 'N100'
    assert tree.get_layer('neck_3').root_node_id == 'N300'
    assert Handoff.model_validate({'nextLayer': 'neck_1', 'nextNodeId': 'N100'}).next_layer == 'neck_1'
    with pytest.raises(ValidationError):
        Handoff.model_validate({'nextLayer': 'neck_9', 'nextNodeId': 'N100'})
    root = Path(__file__).resolve().parents[3]
    data_dir = tmp_path / 'data'
    shutil.copytree(root / 'data', data_dir)
    layer_path = data_dir / 'neck' / 'neck_layer1.json'
    layer = json.loads(layer_path.read_text())
    layer['nodes']['N200']['handoff'] = {'nextLayer': 'elbow_3', 'nextNodeId': 'E3000'}
    layer_path.write_text(json.dumps(layer))
    with pytest.raises(InvalidTreeError, match="handoff skips a layer"):
        DecisionTree(data_dir)


def test_website_schema_and_mobile_handoff_contract() -> None:
    root = Path(__file__).resolve().parents[3]
    fixture = json.loads((root / 'web/src/test/fixtures/openapi.json').read_text())
    live_pattern = app.openapi()['components']['schemas']['Handoff']['properties']['nextLayer']['pattern']
    assert fixture['components']['schemas']['Handoff']['properties']['nextLayer']['pattern'] == live_pattern
    assert fixture['paths']['/api/decision-tree']['post']['parameters'] == app.openapi()['paths']['/api/decision-tree']['post']['parameters']
    assert 'includeNeck' not in fixture['components']['schemas']['DecisionTreeRequest']['properties']
    validator = (root / 'mobile/src/api/validation.ts').read_text()
    assert "typeof value.handoff.nextLayer === 'string'" in validator
    assert isinstance(Handoff.model_validate({'nextLayer': 'neck_3', 'nextNodeId': 'N300'}).next_layer, str)


@pytest.mark.parametrize(('query', 'payload'), [('', {}), ('?includeNeck=false', {}), ('', {'nodeId': '0100'}), ('?includeNeck=false', {'nodeId': '0100'})])
def test_legacy_root_is_exact(api_post: Callable[[str, dict[str, object]], httpx.Response], query: str, payload: dict[str, object]) -> None:
    root = Path(__file__).resolve().parents[1]
    expected = json.loads((root / 'fixtures/legacy-layer0-root.json').read_text())
    response = api_post('/api/decision-tree' + query, payload)
    assert response.status_code == 200
    assert response.json()['node'] == expected


@pytest.mark.parametrize('payload', [{}, {'nodeId': '0100'}])
def test_neck_opt_in_root(api_post: Callable[[str, dict[str, object]], httpx.Response], payload: dict[str, object]) -> None:
    response = api_post('/api/decision-tree?includeNeck=true', payload)
    assert response.status_code == 200
    neck = next(h for h in response.json()['node']['hotspots'] if h['value'] == 'neck')
    assert (neck['label'], neck['enabled'], neck['nextNodeId']) == ('Neck', True, '0140')
    assert api_post('/api/decision-tree', {'includeNeck': True}).status_code == 422


@pytest.mark.parametrize(('query', 'target'), [('', '0900'), ('?includeNeck=false', '0900'), ('?includeNeck=true', '0140')])
def test_neck_selection_obeys_legacy_capability(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    query: str,
    target: str,
) -> None:
    response = api_post('/api/decision-tree' + query, {'nodeId': '0100', 'value': 'neck'})
    assert response.status_code == 200
    assert response.json()['nextNode']['id'] == target
    assert response.json()['route']['targetNodeId'] == target


@pytest.mark.parametrize(('flags', 'target'), [(['N107'], 'N998'), (['N107', 'N103'], 'N999'), (['N103', 'N107'], 'N999')])
def test_unsure_safety_never_overrides_emergency(api_post: Callable[[str, dict[str, object]], httpx.Response], flags: list[str], target: str) -> None:
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': flags, 'patientContext': {'ageGroup': 'adult', 'painSubRegion': 'back_neck'}})
    assert response.status_code == 200
    assert response.json()['nextNode']['id'] == target
