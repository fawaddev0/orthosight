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
    context = {'primaryRegion': 'neck', 'ageGroup': '40_to_49', 'painSubRegion': 'back_neck'}
    screening = DecisionTree().get_node('N100').model_dump(mode='json', by_alias=True)
    for flag in screening['redFlags']:
        response = api_post('/api/decision-tree', {
            'nodeId': 'N100', 'selectedRedFlags': [flag['id']], 'patientContext': context,
        })
        assert response.status_code == 200
        body = response.json()
        assert body['nextNode']['id'] == flag['nextNodeId']
        assert body['nextNode']['type'] == 'info'
        assert body['complete'] is True
        assert body['diagnosis'] is None
        assert 'conditionKey' not in body['patientContext']
    for flags in (['N109', 'N108'], ['N108', 'N109']):
        response = api_post('/api/decision-tree', {
            'nodeId': 'N100', 'selectedRedFlags': flags, 'patientContext': context,
        })
        assert response.json()['nextNode']['id'] == 'N999'
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': [], 'patientContext': {'primaryRegion': 'neck', 'ageGroup': 'under_18', 'painSubRegion': 'back_neck'}})
    assert response.json()['nextNode']['id'] == 'N998'
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': [], 'patientContext': {**context, 'painSubRegion': 'unclear_neck'}})
    assert response.json()['nextNode']['id'] == 'N201'
    response = api_post('/api/decision-tree', {'nodeId': 'N100', 'selectedRedFlags': [], 'patientContext': context})
    assert response.json()['nextNode']['id'] == 'N201'


def test_neck_handoff_schema_and_graph(tmp_path: Path) -> None:
    tree = DecisionTree()
    assert tree.get_layer('neck_1').root_node_id == 'N100'
    assert tree.get_layer('neck_2').root_node_id == 'N201'
    assert tree.get_next_node('N200').id == 'N201'
    assert tree.get_next_node('N290').id == 'N301'
    assert tree.get_layer('neck_3').root_node_id == 'N301'
    assert tree.get_next_node('N390').id == 'N401'
    assert tree.get_layer('neck_4').root_node_id == 'N401'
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
    assert isinstance(Handoff.model_validate({'nextLayer': 'neck_3', 'nextNodeId': 'N301'}).next_layer, str)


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


def test_neck_intake_and_removed_unsure_flag(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
) -> None:
    path = '/api/decision-tree?includeNeck=true'
    map_response = api_post(path, {'nodeId': '0140', 'value': 'unclear_neck'})
    assert map_response.status_code == 200
    selected = next(h for h in map_response.json()['node']['hotspots'] if h['value'] == 'unclear_neck')
    assert selected['clinicalHint'] == 'unclear_neck_pattern'
    context = map_response.json()['patientContext']
    profile = {'ageGroup': '65_plus', 'onsetType': 'gradual', 'duration': 'under_3w', 'healthHistory': ['none']}
    result = api_post(path, {'nodeId': '0200_neck', 'profile': profile, 'patientContext': context})
    assert result.status_code == 200
    assert result.json()['patientContext']['ageGroup'] == '65_plus'
    screen = api_post(path, {'nodeId': 'N100'})
    assert 'N107' not in {flag['id'] for flag in screen.json()['node']['redFlags']}

@pytest.mark.parametrize(('path', 'terminal'), [
    ('local', 'N415'), ('stiff', 'N420'), ('arm', 'N430'), ('head', 'N440'),
    ('injury', 'N450'), ('migraine_features', 'N223'), ('shoulder', 'N228'),
    ('uncleared', 'N219'), ('uncertain', 'N499'), ('tuck_stopped', 'N499'),
])
def test_neck_phase_two_paths(
    api_post: Callable[[str, dict[str, object]], httpx.Response], path: str, terminal: str,
) -> None:
    region = ('neck_head' if path in {'head', 'migraine_features'} else
              'neck_arm' if path == 'arm' else 'unclear_neck' if path == 'uncertain' else 'back_neck')
    context: dict[str, object] = {}
    def step(node: str, **values: object) -> dict[str, object]:
        response = api_post('/api/decision-tree?includeNeck=true', {'nodeId': node, 'patientContext': context, **values})
        assert response.status_code == 200, response.text
        body = response.json()
        context.update(body['patientContext'])
        return body['nextNode']

    assert step('0100', value='neck')['id'] == '0140'
    assert step('0140', value=region)['id'] == '0200_neck'
    assert step('0200_neck', profile={
        'ageGroup': '50_to_64', 'healthHistory': ['none'],
        'onsetType': 'sudden' if path in {'injury', 'uncleared', 'tuck_stopped'} else 'gradual',
        'duration': 'over_12w' if path == 'stiff' else 'under_3w',
    })['id'] == 'N100'
    node = step('N100', selectedRedFlags=[])
    assert node['id'] == 'N201'
    node = step('N201', profile={
        'neckPainRating': '4', 'neckDailyImpact': 'little', 'neckRecoveryBarriers': ['poor_sleep'],
    })
    assert context['neckRecoverySupport'] is True
    if node['id'] == 'N215':
        node = step('N215', profile={'neckInjuryClearance': 'cleared' if path in {'injury', 'tuck_stopped'} else 'not_cleared'})
    if node['id'] == 'N220':
        node = step('N220', profile={
            'neckHeadacheFeatures': ['throbbing' if path == 'migraine_features' else 'none'],
            'neckHeadachePattern': 'same_side_forward', 'neckHeadacheTrigger': 'yes',
        })
    if node['id'] == 'N225':
        node = step('N225', profile={
            'neckAssociatedSymptoms': ['shoulder_load' if path == 'shoulder' else 'none'],
            'neckArmZone': 'thumb_index' if path == 'arm' else 'none',
        })
    if node['id'] == 'N301':
        node = step('N301', profile={
            'neckForward': 'comfortable', 'neckBack': 'limited', 'neckTurnLeft': 'limited',
            'neckTurnRight': 'comfortable', 'neckBendLeft': 'limited', 'neckBendRight': 'comfortable',
            'neckTurnRestriction': 'yes',
            'neckMotionPattern': {'arm': 'arm', 'stiff': 'global', 'uncertain': 'unsure'}.get(path, 'local'),
        })
        assert node['id'] == 'N401'
        node = step('N401', profile={
            'neckArmRelief': 'yes' if path == 'arm' else 'unknown',
            'neckArmCourse': 'stable_one_side' if path == 'arm' else 'other_or_none',
            'neckLocalTenderness': 'yes',
            'neckInjurySensitivity': 'no' if path in {'injury', 'tuck_stopped'} else 'not_applicable',
        })
    if node['id'] == 'N451':
        node = step('N451', profile={'neckChinTuckComfort': 'stopped' if path == 'tuck_stopped' else 'tired'})
    assert node['id'] == terminal
    if node['type'] == 'diagnosis':
        assert context['conditionKey']
        assert context['avoidHomeNeckTraction'] is True
    if path == 'arm':
        assert context['neckReportedLevelHint'] == 'C6'


@pytest.mark.parametrize(('node_id', 'key'), [
    ('N415', 'nonspecific_mechanical_neck_pain'),
    ('N420', 'cervical_spondylosis_provisional'),
    ('N430', 'cervical_radiculopathy_non_progressive'),
    ('N440', 'cervicogenic_headache_provisional'),
    ('N450', 'whiplash_associated_disorder_grade_1_2'),
])
def test_neck_exercise_plan_uses_server_precautions(
    api_post: Callable[[str, dict[str, object]], httpx.Response], node_id: str, key: str,
) -> None:
    diagnosis = DecisionTree().get_node(node_id).model_dump(mode='json', by_alias=True)
    assert diagnosis['contextUpdates']['conditionKey'] == key
    diagnosis['contextUpdates'] = None
    response = api_post('/api/exercise-plan', {
        'diagnosis': diagnosis, 'patient_history': '', 'questionnaire': [],
    })
    assert response.status_code == 200
    assert response.json()['exercises'] == []
    assert len(response.json()['precautions']) == 3


def test_neck_graph_reachability_and_copy() -> None:
    tree = DecisionTree()
    data_dir = Path(__file__).resolve().parents[3] / 'data'
    neck_paths = sorted((data_dir / 'neck').glob('*.json'))
    assert len(neck_paths) == 4
    layers = [json.loads(path.read_text()) for path in [data_dir / 'layer0.json', *neck_paths]]
    nodes = {key: node for layer in layers for key, node in layer['nodes'].items()}
    completed: set[str] = set()
    active: set[str] = set()

    def visit(node_id: str) -> None:
        assert node_id not in active, f'Cycle at {node_id}'
        if node_id in completed:
            return
        node = nodes.get(node_id)
        if node is None:
            assert tree.get_node(node_id).id == node_id
            return
        active.add(node_id)
        edges = [
            item['nextNodeId']
            for group in ('hotspots', 'redFlags', 'options', 'rules')
            for item in node.get(group, [])
        ]
        edges.extend(node[key] for key in ('nextNodeId', 'defaultNextNodeId') if key in node)
        if 'handoff' in node:
            handoff = node['handoff']
            assert handoff['nextNodeId'] in tree.get_layer(handoff['nextLayer']).nodes
            edges.append(handoff['nextNodeId'])
        for target in edges:
            visit(target)
        active.remove(node_id)
        completed.add(node_id)

    visit('0100')
    # Legacy intake nodes are still addressable by existing saved sessions.
    assert set(nodes) - completed == {'0200', '0210'}
    for node_id in ('0200', '0210'):
        visit(node_id)
    assert set(nodes) <= completed
    scoped = {key: node for key, node in nodes.items() if key.startswith('N') or key in {'0140', '0200_neck', '0830', '0900'}}
    serialized = json.dumps(scoped, ensure_ascii=False).lower()
    assert '—' not in serialized
    assert 'existing ndi' not in serialized and 'neckdisabilityband' not in serialized
    assert 'neckdailyimpact' in serialized
