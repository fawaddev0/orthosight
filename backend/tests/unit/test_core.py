import hashlib
import json
import shutil
from pathlib import Path

import pytest

from decision_tree.core import DecisionTree
from decision_tree.exceptions import (
    InvalidChoiceError,
    InvalidLayerError,
    InvalidTreeError,
    NodeNotFoundError,
)
from decision_tree.models import (
    DiagnosisNode,
    QuestionNode,
    ScreeningNode,
    SelfTestNode,
)
from decision_tree.scoring import calculate_quickdash_score

SOURCE_DATA_DIR = Path(__file__).resolve().parents[3] / "data"


def _copy_data(tmp_path: Path) -> Path:
    data_dir = tmp_path / "data"
    shutil.copytree(SOURCE_DATA_DIR, data_dir)
    return data_dir


def _change_node(data_dir: Path, layer: int, node_id: str, change: dict[str, object]) -> None:
    path = data_dir / "shoulder" / f"layer{layer}.json"
    payload = json.loads(path.read_text())
    payload["nodes"][node_id].update(change)
    path.write_text(json.dumps(payload))


def test_loads_all_layers_without_changing_source_data() -> None:
    paths = sorted(SOURCE_DATA_DIR.rglob("*.json"))
    before = {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}

    tree = DecisionTree()

    assert all(tree.get_layer(layer_id).nodes for layer_id in range(5))
    assert isinstance(tree.get_node("100"), ScreeningNode)
    assert isinstance(tree.get_node("200"), QuestionNode)
    assert isinstance(tree.get_node("999"), DiagnosisNode)
    assert tree.get_layer(4).root_node_id == "4100"
    assert before == {path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}


def test_lookup_errors_are_specific() -> None:
    tree = DecisionTree()

    with pytest.raises(NodeNotFoundError):
        tree.get_node("missing")
    with pytest.raises(InvalidLayerError):
        tree.get_layer(5)


def test_layer_lookup_cannot_change_loaded_tree() -> None:
    tree = DecisionTree()
    layer = tree.get_layer(1)
    layer.nodes.pop("100")
    assert tree.get_node("100").id == "100"


def test_rejects_malformed_node(tmp_path: Path) -> None:
    data_dir = _copy_data(tmp_path)
    _change_node(data_dir, 1, "200", {"options": "invalid"})

    with pytest.raises(InvalidTreeError):
        DecisionTree(data_dir)


def test_rejects_missing_target(tmp_path: Path) -> None:
    data_dir = _copy_data(tmp_path)
    path = data_dir / "shoulder" / "layer1.json"
    payload = json.loads(path.read_text())
    payload["nodes"]["200"]["options"][0]["nextNodeId"] = "missing"
    path.write_text(json.dumps(payload))

    with pytest.raises(InvalidTreeError, match="missing"):
        DecisionTree(data_dir)


def test_rejects_duplicate_node_ids(tmp_path: Path) -> None:
    data_dir = _copy_data(tmp_path)
    path = data_dir / "shoulder" / "layer2.json"
    payload = json.loads(path.read_text())
    payload["nodes"]["100"] = json.loads((data_dir / "shoulder" / "layer1.json").read_text())["nodes"]["100"]
    path.write_text(json.dumps(payload))

    with pytest.raises(InvalidTreeError, match="100"):
        DecisionTree(data_dir)


def test_rejects_invalid_handoff(tmp_path: Path) -> None:
    data_dir = _copy_data(tmp_path)
    _change_node(data_dir, 1, "400", {"handoff": {"nextLayer": "2", "nextNodeId": "missing"}})
    with pytest.raises(InvalidTreeError, match="400"):
        DecisionTree(data_dir)


def test_elbow_registry_contains_only_active_layers() -> None:
    tree = DecisionTree()
    assert tree.get_layer("elbow_1").root_node_id == "E100"
    assert tree.get_layer("elbow_4").region == "elbow"
    with pytest.raises(InvalidLayerError):
        tree.get_layer("elbow_2")
    layer = tree.get_layer("elbow_3")
    assert {node.id for node in layer.nodes.values() if isinstance(node, SelfTestNode)} == {
        "E3000", "E3100", "E3250", "E3400", "E3500", "E3650", "E3710",
    }


def test_wrist_registry_and_active_self_tests() -> None:
    tree = DecisionTree()
    with pytest.raises(InvalidLayerError):
        tree.get_layer("wrist_2")
    question = tree.get_node("W230")
    assert isinstance(question, QuestionNode)
    assert {option.value for option in question.options} == {"5", "6"}
    for prefix in ("W45", "W380", "W385", "W485"):
        for suffix in ("0", "1", "3"):
            with pytest.raises(NodeNotFoundError):
                tree.get_node(prefix + suffix)
    layer = tree.get_layer("wrist_3")
    assert {node.id for node in layer.nodes.values() if isinstance(node, SelfTestNode)} == {
        "W3500", "W3650", "W3750", "W3805", "W3814",
    }


def test_legacy_quickdash_scoring() -> None:
    assert calculate_quickdash_score(dict.fromkeys(range(1, 12), 1)) == {"score": 0}
    assert calculate_quickdash_score(dict.fromkeys(range(1, 12), 5)) == {"score": 100}
    with pytest.raises(ValueError, match="at least 10 valid responses"):
        calculate_quickdash_score(dict.fromkeys(range(1, 10), 2))


def test_intake_starts_with_body_map_and_saves_context() -> None:
    tree = DecisionTree()
    assert tree.get_root_node().id == "0100"
    assert tree.get_next_node("0100", answer="knee").id == "0900"
    assert tree.patient_context["primaryRegion"] == "knee"


def test_graph_targets_exist_in_declared_layers() -> None:
    paths = [
        SOURCE_DATA_DIR / "layer0.json",
        *sorted((SOURCE_DATA_DIR / "shoulder").glob("layer*.json")),
        *sorted((SOURCE_DATA_DIR / "elbow").glob("elbow_layer*.json")),
        *sorted((SOURCE_DATA_DIR / "wrist").glob("wrist_layer*.json")),
        *sorted((SOURCE_DATA_DIR / "neck").glob("neck_layer*.json")),
        *sorted((SOURCE_DATA_DIR / "upper-back").glob("upper_back_layer*.json")),
    ]
    layers = {payload["id"]: payload for path in paths if (payload := json.loads(path.read_text()))}
    for layer_id, layer in layers.items():
        for node in layer["nodes"].values():
            targets = []
            for key in ("nextNodeId", "defaultNextNodeId"):
                if key in node:
                    targets.append(node[key])
            for key in ("hotspots", "redFlags", "options", "rules"):
                targets.extend(item["nextNodeId"] for item in node.get(key, []) if "nextNodeId" in item)
            assert all(target in layer["nodes"] for target in targets), (layer_id, node["id"])
            if "handoff" in node:
                handoff = node["handoff"]
                assert handoff["nextNodeId"] in layers[handoff["nextLayer"]]["nodes"]


def _shoulder_intake(tree: DecisionTree, onset: str = "gradual", history: str = "diabetes") -> None:
    from decision_tree.core import evaluate_step

    assert evaluate_step(tree, "0100", answer="shoulder").id == "0110"
    assert evaluate_step(tree, "0110", answer="outer_arm").id == "0200_shoulder"
    assert evaluate_step(tree, "0200_shoulder", profile={"mainFeeling":"stiff", "onsetType":onset, "ageGroup":"40_to_65", "duration":"3_to_9m", "affectedSide":"right", "nightPain":"yes", "healthHistory":[history]}).id == "100"


def test_red_flag_stops_after_intake() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    _shoulder_intake(tree)
    assert evaluate_step(tree, "100", selected_red_flags=["rf_vascular_cardiac"]).id == "999"
    assert evaluate_step(tree, "999") is None


@pytest.mark.parametrize(("joint_feel", "entry", "outcome"), [("smooth", "4100", "4810_mod_low"), ("grinding", "4750", "4850")])
def test_complete_shoulder_paths(joint_feel: str, entry: str, outcome: str) -> None:
    from decision_tree.core import evaluate_step
    tree = DecisionTree()
    _shoulder_intake(tree)
    assert evaluate_step(tree, "100", selected_red_flags=[]).id == "3000"
    assert evaluate_step(tree, "3000", answer="1").id == "3100"
    assert evaluate_step(tree, "3100", answer="1").id == "3150"
    assert evaluate_step(tree, "3150", profile={"handBehindBack":"limited", "jointFeel":joint_feel}).id == entry
    assert evaluate_step(tree, entry, profile={"irritabilityLevel":"low", "pacingTrack":"standard", "escalation":"no"}).id == outcome


def test_posterior_instability_with_hypermobility() -> None:
    from decision_tree.core import evaluate_step
    tree = DecisionTree()
    _shoulder_intake(tree, history="hypermobility")
    tree.patient_context["painSubRegion"] = "back_shoulder"
    assert evaluate_step(tree, "100", selected_red_flags=[]).id == "3700"
    assert evaluate_step(tree, "3700", answer="2").id == "4710"
    assert evaluate_step(tree, "4700", profile={"irritabilityLevel":"low", "pacingTrack":"standard", "escalation":"no"}).id == "4870_posterior"


def test_systemic_safety_flag_routes_to_priority_doctor_review() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    assert evaluate_step(tree, "100", selected_red_flags=["rf_systemic_postop"]).id == "310"
    diagnosis = tree.get_node("310")
    assert isinstance(diagnosis, DiagnosisNode)
    assert diagnosis.clinical_differentials is not None
    assert "Polymyalgia rheumatica (PMR)" in diagnosis.clinical_differentials


def test_anterior_instability_routes_to_stability_plan_or_evaluation() -> None:
    from decision_tree.core import evaluate_step
    tree = DecisionTree()
    assert evaluate_step(tree, "3700", answer="1").id == "4710"
    profile = {"irritabilityLevel":"low", "pacingTrack":"standard", "escalation":"no"}
    assert evaluate_step(tree, "4700", profile=profile).id == "4870_anterior"
    assert evaluate_step(tree, "4700", profile=profile | {"escalation":"yes"}).id == "4920"


def test_unclear_stability_refers_for_in_person_assessment() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    context = {"onsetType": "gradual", "healthHistory": ["hypermobility"]}
    result = evaluate_step(tree, "3700", answer="3", session_state=context)
    assert result is not None and result.id == "3950"
    assert evaluate_step(tree, "3950", session_state=context) is None


def test_standalone_context_fallback_and_profile_validation() -> None:
    tree = DecisionTree()
    assert tree.get_next_node("2000") is None
    with pytest.raises(InvalidChoiceError):
        tree.get_next_node("0200", profile={"ageGroup": "40_to_60"})
    assert tree.patient_context == {}


def test_canonical_regions_load_and_health_history_none_is_exclusive() -> None:
    tree = DecisionTree()
    assert tree.get_layer("elbow_1").root_node_id == "E100"
    assert tree.get_next_node("0810").id == "E100"
    with pytest.raises(InvalidChoiceError):
        tree.get_next_node("0210", profile={"onsetType": "gradual", "duration": "under_6w", "nightPain": "no", "healthHistory": ["none", "diabetes"]})




def test_shoulder_intake_collects_each_fact_once() -> None:
    from decision_tree.core import evaluate_step
    from decision_tree.models import PatientProfileNode

    tree = DecisionTree()
    assert evaluate_step(tree, '0100', answer='shoulder').id == '0110'
    for hotspot in tree.get_node('0110').hotspots:
        assert evaluate_step(tree, '0110', answer=hotspot.value).id == '0200_shoulder'
    first = tree.get_node('0200_shoulder')
    assert isinstance(first, PatientProfileNode)
    fields = first.fields
    assert [field.key for field in fields] == [
        'mainFeeling', 'onsetType', 'ageGroup', 'duration', 'affectedSide', 'nightPain', 'healthHistory',
    ]
    defaults: dict[str, str | list[str]] = {
        'mainFeeling': 'stiff', 'onsetType': 'gradual', 'ageGroup': '40_to_65',
        'duration': '1_to_3m', 'affectedSide': 'right', 'nightPain': 'no', 'healthHistory': ['none'],
    }
    for field in fields:
        assert field.required
        assert field.input_type == ('multi_select' if field.key == 'healthHistory' else 'single_select')
        for option in field.options:
            answers = defaults | {field.key: [option.value] if field.input_type == 'multi_select' else option.value}
            context: dict[str, str | list[str] | bool] = {'primaryRegion': 'shoulder'}
            assert evaluate_step(tree, first.id, profile=answers, session_state=context).id == '100'
            assert all(context[key] == value for key, value in answers.items())
    with pytest.raises(InvalidChoiceError):
        tree.get_next_node(first.id, profile=defaults | {'healthHistory': ['none', 'prior_surgery']})


def test_shoulder_safety_groups_prioritize_urgent_care() -> None:
    from itertools import combinations

    from decision_tree.core import evaluate_step
    from decision_tree.models import ScreeningNode

    tree = DecisionTree()
    screen = tree.get_node('100')
    assert isinstance(screen, ScreeningNode)
    urgent = ['rf_infection', 'rf_vascular_cardiac', 'rf_trauma_locked', 'rf_neuro_emergency']
    flags = [*urgent, 'rf_systemic_postop']
    assert screen.title == 'Quick Safety Check'
    assert [flag.id for flag in screen.red_flags] == flags
    for count in range(len(flags) + 1):
        for selected in combinations(flags, count):
            for ordered in (list(selected), list(reversed(selected))):
                expected = '999' if set(urgent).intersection(selected) else '310' if selected else '3000'
                result = evaluate_step(tree, '100', selected_red_flags=ordered, session_state={'painSubRegion': 'outer_arm', 'mainFeeling': 'stiff', 'ageGroup': '40_to_65', 'healthHistory': ['none']})
                assert result.id == expected
                if selected:
                    assert evaluate_step(tree, result.id) is None
                    assert result.handoff is None


@pytest.mark.parametrize('subregion', ['outer_arm', 'front_shoulder', 'top_shoulder', 'back_shoulder', 'deep_all_around', 'neck_to_arm'])
def test_shoulder_neck_check_only_for_neck_body_map(subregion: str) -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    context: dict[str, str | list[str] | bool] = {'painSubRegion': subregion, 'mainFeeling': 'stiff', 'ageGroup': '40_to_65', 'onsetType': 'gradual', 'healthHistory': ['none']}
    result = evaluate_step(tree, '100', selected_red_flags=[], session_state=context)
    if subregion == 'neck_to_arm':
        assert result.id == '200'
        for answer in ['1', '2']:
            assert evaluate_step(tree, '200', answer=answer, session_state=context).id == '300'
        result = evaluate_step(tree, '200', answer='3', session_state=context)
    assert result.id == ('3500' if subregion == 'top_shoulder' else '3000')


@pytest.mark.parametrize(('pain', 'feeling', 'age', 'history', 'target'), [
    ('top_shoulder', 'loose_or_slipping', 'under_40', ['prior_dislocation'], '3500'),
    ('outer_arm', 'top_bone_ache', '40_to_65', ['none'], '3500'),
    ('outer_arm', 'loose_or_slipping', 'over_65', ['none'], '3700'),
    ('front_shoulder', 'deep_ache', 'under_40', ['none'], '3700'),
    ('back_shoulder', 'stiff', 'over_65', ['prior_dislocation'], '3700'),
    ('front_shoulder', 'stiff', 'over_65', ['hypermobility'], '3700'),
    ('deep_all_around', 'stiff', '40_to_65', ['diabetes'], '3000'),
])
def test_silent_shoulder_track_routing(pain: str, feeling: str, age: str, history: list[str], target: str) -> None:
    from decision_tree.core import evaluate_step
    tree = DecisionTree()
    context: dict[str, str | list[str] | bool] = {'painSubRegion': pain, 'mainFeeling': feeling, 'ageGroup': age, 'onsetType': 'gradual', 'healthHistory': history}
    assert evaluate_step(tree, '400', session_state=context).id == target
