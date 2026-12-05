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
    QuestionnaireEvalNode,
    QuestionNode,
    ScreeningNode,
)

SOURCE_DATA_DIR = Path(__file__).resolve().parents[2] / "data"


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


def test_questionnaire_eval_node_routing() -> None:
    tree = DecisionTree()

    assert isinstance(tree.get_node("2410"), QuestionnaireEvalNode)
    assert tree.get_next_node("2410", eval_scores={"fabq_pa": 16, "fabq_w": 10}).id == "2960"
    assert tree.get_next_node("2410", eval_scores={"fabq_pa": 5, "fabq_w": 10}).id == "2950"


def test_questionnaire_eval_raises_on_missing_or_invalid_scores() -> None:
    tree = DecisionTree()

    with pytest.raises(InvalidChoiceError):
        tree.get_next_node("2410", eval_scores={})
    with pytest.raises(InvalidChoiceError):
        tree.get_next_node("2410", answer="invalid")


def test_intake_starts_with_body_map_and_saves_context() -> None:
    tree = DecisionTree()
    assert tree.get_root_node().id == "0100"
    assert tree.get_next_node("0100", answer="knee").id == "0900"
    assert tree.patient_context["primaryRegion"] == "knee"


def test_graph_targets_exist_in_declared_layers() -> None:
    paths = [SOURCE_DATA_DIR / "layer0.json", *sorted((SOURCE_DATA_DIR / "shoulder").glob("layer*.json")), *sorted((SOURCE_DATA_DIR / "elbow").glob("elbow_layer*.json")), *sorted((SOURCE_DATA_DIR / "wrist").glob("wrist_layer*.json"))]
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
    assert evaluate_step(tree, "0110", answer="outer_arm").id == "0200"
    assert evaluate_step(tree, "0200", profile={"ageGroup": "40_to_60", "sex": "female", "affectedSide": "right"}).id == "0210"
    assert evaluate_step(tree, "0210", profile={"onsetType": onset, "duration": "over_12w", "nightPain": "yes", "healthHistory": [history]}).id == "0800"
    assert evaluate_step(tree, "0800").id == "100"


def test_red_flag_stops_after_intake() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    _shoulder_intake(tree)
    for node, target in [("100", "110"), ("110", "120"), ("120", "130")]:
        assert evaluate_step(tree, node, selected_red_flags=[]).id == target
    assert evaluate_step(tree, "130", selected_red_flags=["131"]).id == "999"
    assert evaluate_step(tree, "999") is None


@pytest.mark.parametrize(
    ("onset", "movement", "diagnosis", "questionnaire", "outcome"),
    [
        ("gradual", [("3000", "2"), ("3100", "1"), ("3200", "1"), ("3210", "1")], "3910", "4100", "4810"),
        ("sudden", [("3000", "1"), ("3300", "1"), ("3310", "1")], "3920", "4400", "4910"),
        ("gradual", [("3000", "1"), ("3300", "2"), ("3400", "3"), ("3420", "2"), ("3430", "1"), ("3435", "1")], "3935", "4200", "4820"),
        ("gradual", [("3000", "1"), ("3300", "2"), ("3400", "2"), ("3500", "1")], "3960", "4500", "4840"),
        ("gradual", [("3000", "2"), ("3100", "1"), ("3200", "1"), ("3210", "2")], "3990", "4750", "4850"),
        ("gradual", [("3000", "1"), ("3300", "2"), ("3400", "3"), ("3420", "2"), ("3430", "2"), ("3500", "2"), ("3510", "1")], "3970", "4600", "4860"),
    ],
)
def test_complete_shoulder_paths(onset: str, movement: list[tuple[str, str]], diagnosis: str, questionnaire: str, outcome: str) -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    _shoulder_intake(tree, onset)
    for node, target in [("100", "110"), ("110", "120"), ("120", "130"), ("130", "200")]:
        assert evaluate_step(tree, node, selected_red_flags=[]).id == target
    assert evaluate_step(tree, "200", answer="2").id == "210"
    assert evaluate_step(tree, "210", answer="1").id == "400"
    history_node = evaluate_step(tree, "400")
    assert history_node.id == ("2430" if onset == "sudden" else "2410")
    profile_node = evaluate_step(tree, history_node.id, fabq_answers={})
    assert evaluate_step(tree, profile_node.id).id == "3000"
    for index, (node, answer) in enumerate(movement):
        expected = movement[index + 1][0] if index + 1 < len(movement) else diagnosis
        assert evaluate_step(tree, node, answer=answer).id == expected
    assert evaluate_step(tree, diagnosis).id == questionnaire
    result = evaluate_step(tree, questionnaire, quickdash_answers={i: 1 for i in range(1, 12)})
    if result.id in {"4110", "4210", "4510", "4610", "4760"}:
        result = evaluate_step(tree, result.id, answer="1")
    assert result.id == outcome
    assert tree.patient_context["onsetType"] == onset


def test_posterior_instability_with_hypermobility() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    _shoulder_intake(tree, history="hypermobility")
    for node, target in [("100", "110"), ("110", "120"), ("120", "130"), ("130", "200")]:
        assert evaluate_step(tree, node, selected_red_flags=[]).id == target
    assert evaluate_step(tree, "200", answer="2").id == "210"
    assert evaluate_step(tree, "210", answer="1").id == "400"
    assert tree.patient_context["healthHistory"] == ["hypermobility"]
    assert tree.get_next_node("2000").id == "2440"
    assert evaluate_step(tree, "400").id == "2440"
    assert evaluate_step(tree, "2440", fabq_answers={}).id == "2970"
    assert evaluate_step(tree, "2970").id == "3000"
    for node, answer, target in [("3000", "1", "3300"), ("3300", "2", "3400"), ("3400", "3", "3420"), ("3420", "2", "3430"), ("3430", "2", "3500"), ("3500", "2", "3510"), ("3510", "3", "3520"), ("3520", "2", "3982")]:
        assert evaluate_step(tree, node, answer=answer).id == target
    assert evaluate_step(tree, "3982").id == "4700"
    assert evaluate_step(tree, "4700", quickdash_answers={i: 1 for i in range(1, 12)}).id == "4710"
    assert evaluate_step(tree, "4710", answer="1").id == "4870"


def test_pmr_safety_flag_routes_to_urgent_care() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    assert evaluate_step(tree, "120", selected_red_flags=["125"]).id == "999"
    diagnosis = tree.get_node("999")
    assert isinstance(diagnosis, DiagnosisNode)
    assert diagnosis.clinical_differentials is not None
    assert "Polymyalgia rheumatica (PMR)" in diagnosis.clinical_differentials


def test_anterior_instability_routes_to_stability_plan_or_evaluation() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    assert evaluate_step(tree, "3520", answer="1").id == "3984"
    assert evaluate_step(tree, "3984").id == "4700"
    assert evaluate_step(tree, "4700", quickdash_answers={i: 1 for i in range(1, 12)}).id == "4710"
    assert evaluate_step(tree, "4710", answer="1").id == "4870"
    assert evaluate_step(tree, "4710", answer="2").id == "4920"


def test_postural_muscle_tension_routes_to_dedicated_plan() -> None:
    from decision_tree.core import evaluate_step

    tree = DecisionTree()
    assert evaluate_step(tree, "3520", answer="4").id == "3530"
    assert evaluate_step(tree, "3530", answer="2").id == "3955"
    assert evaluate_step(tree, "3530", answer="3").id == "3950"
    assert evaluate_step(tree, "3955").id == "4350"
    assert evaluate_step(tree, "4350", quickdash_answers={i: 1 for i in range(1, 12)}).id == "4835"
    assert evaluate_step(tree, "4350", quickdash_answers={i: 5 for i in range(1, 12)}).id == "4920"


def test_standalone_context_fallback_and_profile_validation() -> None:
    tree = DecisionTree()
    assert tree.get_next_node("2000") is None
    assert tree.get_next_node("2000", answer="2").id == "2410"
    with pytest.raises(InvalidChoiceError):
        tree.get_next_node("0200", profile={"ageGroup": "40_to_60"})
    assert tree.patient_context == {}


def test_canonical_regions_load_and_health_history_none_is_exclusive() -> None:
    tree = DecisionTree()
    assert tree.get_layer("elbow_1").root_node_id == "E100"
    assert tree.get_next_node("0810").id == "E100"
    with pytest.raises(InvalidChoiceError):
        tree.get_next_node("0210", profile={"onsetType": "gradual", "duration": "under_6w", "nightPain": "no", "healthHistory": ["none", "diabetes"]})
