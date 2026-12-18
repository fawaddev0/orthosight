"""End-to-end shoulder scenarios and release guardrails."""
import json
from pathlib import Path

import pytest

from decision_tree.core import SILENT_SHOULDER_HANDOFFS, DecisionTree, evaluate_step
from decision_tree.models import (
    BodyMapNode,
    DiagnosisNode,
    PatientProfileNode,
    QuestionNode,
    ScreeningNode,
    SelfTestNode,
)
from rag.response_generator import _retrieval_condition

ROOT = Path(__file__).resolve().parents[3]
PATIENT_KEYS = {'title', 'patientTitle', 'questionText', 'patientText', 'primaryDiagnosis', 'label', 'helperText', 'safetyCue', 'nextSteps', 'differentials'}

@pytest.mark.parametrize(('name','subregion','profile','flags','answers','expected'), [
 ('frozen high','outer_arm',{'ageGroup':'40_to_65','duration':'1_to_3m','healthHistory':['diabetes'],'nightPain':'yes'},[],{'3000':'1','3100':'1','3150':{'handBehindBack':'limited','jointFeel':'smooth'},'4100':{'irritabilityLevel':'high'},'4004':{'pacingTrack':'calm_first','escalation':'no'}},'4810_high'),
 ('frozen moderate','outer_arm',{'ageGroup':'40_to_65','duration':'3_to_9m'},[],{'3000':'1','3100':'1','3150':{'handBehindBack':'limited','jointFeel':'smooth'},'4100':{'irritabilityLevel':'moderate'},'4004':{'pacingTrack':'standard','escalation':'no'}},'4810_mod_low'),
 ('secondary wear','deep_all_around',{'ageGroup':'under_40','duration':'1_to_3m','mainFeeling':'deep_ache','healthHistory':['prior_dislocation','prior_surgery']},[],{'3000':'1','3100':'2','3150':{'handBehindBack':'limited','jointFeel':'smooth'},'4750':{'irritabilityLevel':'moderate'},'4004':{'pacingTrack':'standard','escalation':'no'}},'4850'),
 ('primary wear','deep_all_around',{'ageGroup':'over_65','duration':'3_to_9m','mainFeeling':'deep_ache'},[],{'3000':'1','3100':'1','3150':{'handBehindBack':'limited','jointFeel':'grinding'},'4750':{'irritabilityLevel':'moderate'},'4004':{'pacingTrack':'standard','escalation':'no'}},'4850'),
 ('top wear','top_shoulder',{'ageGroup':'40_to_65','onsetType':'repetitive','mainFeeling':'top_bone_ache'},[],{'3500':'1','3510':'1','4500':{'irritabilityLevel':'moderate'},'4004':{'pacingTrack':'standard','escalation':'no'}},'4840'),
 ('infection','top_shoulder',{'healthHistory':['diabetes']},['rf_infection'],{},'999'),
 ('anterior recurrent','front_shoulder',{'ageGroup':'under_40','mainFeeling':'loose_or_slipping','healthHistory':['prior_dislocation']},[],{'3700':'1','4710':'multiple'},'4920'),
 ('posterior gym','back_shoulder',{'ageGroup':'under_40','mainFeeling':'loose_or_slipping','healthHistory':['heavy_pushing_or_overhead']},[],{'3700':'2','4710':'never','4700':{'irritabilityLevel':'moderate'},'4005':{'pacingTrack':'standard','escalation':'no'}},'4870_posterior'),
 ('locked','back_shoulder',{'onsetType':'sudden_trauma'},['rf_trauma_locked'],{},'999'),
 ('neck','neck_to_arm',{},[],{'200':'1'},'300'),
])
def test_clinical_case(name: str, subregion: str, profile: dict[str, str | list[str]], flags: list[str], answers: dict[str, str | dict[str, str]], expected: str) -> None:
    tree=DecisionTree(); state: dict[str, str | list[str] | bool]={}; node=tree.get_root_node(); screens=[]
    data={'mainFeeling':'stiff','onsetType':'gradual','ageGroup':'40_to_65','duration':'1_to_3m','affectedSide':'right','nightPain':'no','healthHistory':['none']} | profile
    while True:
        screens.append(node.id)
        assert len(screens)<=10, (name, screens)
        assert node.type != 'questionnaire_eval', (name,node.id)
        if isinstance(node, DiagnosisNode) and not node.handoff:
            assert node.id==expected,(name,screens);break
        if isinstance(node, BodyMapNode):
            node=evaluate_step(tree,node.id,answer='shoulder' if node.id=='0100' else subregion,session_state=state)
        elif node.id=='0200_shoulder':
            node=evaluate_step(tree,node.id,profile=data,session_state=state)
        elif isinstance(node, ScreeningNode):node=evaluate_step(tree,node.id,selected_red_flags=flags,session_state=state)
        elif isinstance(node, PatientProfileNode):
            values = answers[node.id]
            assert isinstance(values, dict)
            if node.id in {'4100','4500','4700','4750'}:
                extra = answers['4005' if node.id == '4700' else '4004']
                assert isinstance(extra, dict)
                values = values | extra
            node=evaluate_step(tree,node.id,profile=values,session_state=state)
        elif isinstance(node,(QuestionNode,SelfTestNode)):node=evaluate_step(tree,node.id,answer=answers[node.id],session_state=state)
        else: pytest.fail(f'{name}: unexpected node {node.id}')
        assert node is not None


def test_shoulder_patient_language() -> None:
    for path in [ROOT/'data/layer0.json',*(ROOT/f'data/shoulder/layer{i}.json' for i in range(1,5))]:
        nodes=json.loads(path.read_text())['nodes']
        def check(value: object, key: str='', source: Path=path) -> None:
            if isinstance(value,dict):
                for k,v in value.items(): check(v,k)
            elif isinstance(value,list):
                for item in value: check(item,key)
            elif isinstance(value,str) and key in PATIENT_KEYS:
                assert '—' not in value and '–' not in value,(source,key,value)
        for node in nodes.values(): check(node)


def test_shoulder_recommender_condition_keys() -> None:
    tree=DecisionTree()
    expected={'4810_high':'Adhesive Capsulitis (High Irritability)','4810_mod_low':'Adhesive Capsulitis','4850':'Glenohumeral Osteoarthritis','4840':'AC Joint Osteoarthritis','4870_anterior':'Anterior Glenohumeral Instability','4870_posterior':'Posterior Glenohumeral Instability'}
    for key,value in expected.items():
        node=tree.get_node(key)
        assert isinstance(node,DiagnosisNode)
        assert not node.handoff and _retrieval_condition(node)==value


def test_no_broken_links_or_unreachable_nodes() -> None:
    tree = DecisionTree()
    layers = [tree.get_layer(key) for key in ['0', '1', '2', '3', '4']]
    nodes = {key: node for layer in layers for key, node in layer.nodes.items()}
    all_nodes = {key for layer in tree._layers.values() for key in layer.nodes}
    visited: set[str] = set()
    stack = ['0100']
    while stack:
        key = stack.pop()
        if key in visited or key not in nodes:
            continue
        visited.add(key)
        node = nodes[key].model_dump(mode='json', by_alias=True, exclude_none=True)
        targets = []
        for field in ('nextNodeId', 'defaultNextNodeId'):
            if field in node:
                targets.append(node[field])
        for field in ('hotspots', 'redFlags', 'options', 'rules'):
            targets.extend(item['nextNodeId'] for item in node.get(field, []))
        if 'handoff' in node:
            targets.append(node['handoff']['nextNodeId'])
        assert all(target in all_nodes for target in targets), (key, targets)
        stack.extend(targets)
    assert visited == set(nodes), set(nodes) - visited


def test_every_shoulder_path_has_at_most_ten_screens_and_no_cycles() -> None:
    tree = DecisionTree()
    nodes = {key: node for layer in [tree.get_layer(k) for k in ('0','1','2','3','4')] for key, node in layer.nodes.items()}
    max_path: list[str] = []
    def visit(key: str, trail: tuple[str, ...], screens: tuple[str, ...]) -> None:
        nonlocal max_path
        assert key not in trail, (*trail, key)
        node = nodes[key]
        if node.type == 'questionnaire_eval':
            pytest.fail(f'Shoulder path reached questionnaire {key}')
        if node.type not in {'router','context_eval'} and key not in SILENT_SHOULDER_HANDOFFS:
            screens = (*screens, key)
        if len(screens) > len(max_path): max_path = list(screens)
        assert len(screens) <= 10, screens
        raw = node.model_dump(mode='json', by_alias=True, exclude_none=True)
        targets = []
        for field in ('nextNodeId','defaultNextNodeId'):
            if field in raw: targets.append(raw[field])
        for field in ('hotspots','redFlags','options','rules'):
            targets.extend(item['nextNodeId'] for item in raw.get(field, []))
        if raw.get('handoff'): targets.append(raw['handoff']['nextNodeId'])
        if key == '0100': targets = ['0110']
        for target in set(targets):
            if target in nodes: visit(target, (*trail,key), screens)
    visit('0100', (), ())
    assert len(max_path) == 10


@pytest.mark.parametrize(('region','subregion','detail','bridge','root','next_id'), [
    ('elbow','outer_elbow','0120','0810','E100','E110'),
    ('wrist','thumb_side_wrist','0130','0820','W100','W110'),
])
def test_other_regions_preserve_intake_and_safety(region: str, subregion: str, detail: str, bridge: str, root: str, next_id: str) -> None:
    tree = DecisionTree()
    ctx: dict[str, str | list[str] | bool] = {}
    assert evaluate_step(tree,'0100',answer=region,session_state=ctx).id == detail
    assert evaluate_step(tree,detail,answer=subregion,session_state=ctx).id == '0200'
    assert evaluate_step(tree,'0200',profile={'ageGroup':'30_to_39','sex':'female','affectedSide':'right'},session_state=ctx).id == '0210'
    assert evaluate_step(tree,'0210',profile={'onsetType':'gradual','duration':'under_6w','nightPain':'no','healthHistory':['none']},session_state=ctx).id == bridge
    assert evaluate_step(tree,bridge,session_state=ctx).id == root
    assert evaluate_step(tree,root,selected_red_flags=[],session_state=ctx).id == next_id
    screening=tree.get_node(root)
    assert isinstance(screening, ScreeningNode)
    urgent=next(flag for flag in screening.red_flags if flag.next_node_id.endswith('999'))
    assert evaluate_step(tree,root,selected_red_flags=[urgent.id],session_state=ctx).id == urgent.next_node_id
