"""Regression tests for cross-region assessment safety."""

import pytest

from decision_tree.core import DecisionTree, evaluate_step


def test_under_18_automatic_triage() -> None:
    tree = DecisionTree()
    for node, expected in [("E100", "E998"), ("W100", "W998")]:
        context: dict[str, str | list[str]] = {
            "ageGroup": "under_18",
            "painSubRegion": "outer_elbow",
        }
        assert (
            evaluate_step(tree, node, selected_red_flags=[], session_state=context).id
            == expected
        )


def test_elbow_layer4_routes_by_exercise_history_and_duration() -> None:
    tree = DecisionTree()
    for node_id, home_id in (("E4110", "E4810"), ("E4410", "E4820")):
        assert evaluate_step(tree, node_id, answer="1").id == home_id
        assert evaluate_step(tree, node_id, answer="2").id == "E4920"
    assert evaluate_step(tree, "E4310", session_state={"duration": "over_12w"}).id == "E4920"
    assert evaluate_step(tree, "E4310", session_state={"duration": "under_6w"}).id == "E4830"


def test_shoulders_chronicity_and_wrist_history() -> None:
    tree = DecisionTree()
    assert evaluate_step(
        tree, "4100",
        profile={"irritabilityLevel": "severe_unable"},
        session_state={"duration": "over_12w", "shoulderCondition": "frozen"},
    ).id == "4920"
    context: dict[str, str | list[str] | bool] = {"primaryRegion": "wrist"}
    profile = {
        "ageGroup": "adult", "onsetType": "gradual", "duration": "under_6w",
        "healthHistory": ["metabolic_or_thyroid"],
    }
    assert evaluate_step(tree, "0200_wrist", profile=profile, session_state=context).id == "W100"
    assert context["healthHistory"] == ["metabolic_or_thyroid"]
    assert "ctsMetabolicRisk" not in context and "higherPersistenceRisk" not in context


def test_full_graph_contracts() -> None:
    import json
    from pathlib import Path

    root = Path(__file__).resolve().parents[3] / "data"
    paths = [
        root / "layer0.json",
        *root.glob("shoulder/*.json"),
        *root.glob("elbow/*.json"),
        *root.glob("wrist/*.json"),
        *root.glob("neck/*.json"),
        *root.glob("upper-back/upper_back_layer*.json"),
    ]
    nodes = {k: n for p in paths for k, n in json.loads(p.read_text())["nodes"].items()}

    def targets(node: dict[str, object]) -> list[str]:
        result = []
        for key in ("nextNodeId", "defaultNextNodeId"):
            if key in node:
                result.append(node[key])
        for key in ("hotspots", "redFlags", "options", "rules"):
            result.extend(item["nextNodeId"] for item in node.get(key, []))
        if "handoff" in node:
            result.append(node["handoff"]["nextNodeId"])
        return result

    visited = set()
    visiting = set()

    def walk(key: str) -> None:
        assert key in nodes, key
        assert key not in visiting, key
        if key in visited:
            return
        visiting.add(key)
        for target in targets(nodes[key]):
            walk(target)
        visiting.remove(key)
        visited.add(key)

    walk("0100")
    assert visited.isdisjoint({"0200", "0210"})
    walk("0200")  # The shared profiles remain available to legacy clients.
    assert visited == set(nodes), set(nodes) - visited
    for node in nodes.values():
        if node["type"] == "self_test":
            assert node.get("media"), node["id"]
        if node["type"] in ("question", "self_test"):
            assert len({x["nextNodeId"] for x in node["options"]}) > 1, node["id"]
        if node["type"] == "diagnosis" and not node.get("handoff"):
            assert "nextSteps" in node and "clinicalDifferentials" in node, node["id"]
        if node["type"] == "screening" and node["id"] not in {"E100", "W100", "N100", "UB100"}:
            assert not (
                {x["nextNodeId"][-3:] for x in node["redFlags"]} >= {"998", "999"}
            ), node["id"]
    assert {"E312", "E315", "E502", "E503", "E4810", "E4820", "E4830", "E4920", "W4854", "W4857", "W998"} <= visited


@pytest.mark.parametrize(("node_id", "answer", "expected"), [
    ("E3000", "1", "E3400"), ("E3000", "2", "E3100"),
    ("E3100", "1", "E3400"), ("E3100", "2", "E3250"), ("E3100", "3", "E3400"),
    ("E3250", "1", "E3400"), ("E3250", "2", "E3950"),
    ("E3400", "1", "E3910"), ("E3400", "2", "E3940"),
    ("E3500", "1", "E3710"), ("E3500", "2", "E3650"), ("E3500", "3", "E3710"),
    ("E3500", "4", "E3990"),
    ("E3650", "1", "E3710"), ("E3650", "2", "E3990"), ("E3650", "3", "E3960"),
    ("E3710", "1", "E3970"), ("E3710", "2", "E3940"),
    ("E3910", None, "E4110"), ("E3970", None, "E4410"),
    ("E3950", None, "E4310"), ("E3960", None, "E4310"),
    ("E3940", None, None), ("E3990", None, None),
])
def test_elbow_self_test_routes(node_id: str, answer: str | None, expected: str | None) -> None:
    context: dict[str, str | list[str] | bool] = {"duration": "under_6w"}
    result = evaluate_step(DecisionTree(), node_id, answer=answer, session_state=context)
    if node_id in {"E3950", "E3960"}:
        # The public evaluator follows the duration rule immediately.
        assert result is not None and result.id == "E4830"
        assert DecisionTree().get_next_node(node_id).id == expected
    else:
        assert (result.id if result else None) == expected
    assert "highFABQ" not in context


def test_context_rules_use_live_intake_values_and_boolean_flags() -> None:
    import json
    import re
    from pathlib import Path

    root = Path(__file__).resolve().parents[3] / "data"
    paths = [
        root / "layer0.json",
        *root.glob("shoulder/*.json"),
        *root.glob("elbow/*.json"),
        *root.glob("wrist/*.json"),
        *root.glob("neck/*.json"),
    ]
    payloads = [json.loads(path.read_text()) for path in paths]
    intake = payloads[0]["nodes"]
    enums: dict[str, set[str]] = {}
    for node in intake.values():
        if node["type"] == "patient_profile":
            for field in node["fields"]:
                enums.setdefault(field["key"], set()).update(
                    option["value"] for option in field["options"]
                )
    enums["painSubRegion"] = {
        option["value"]
        for node in intake.values()
        if node["type"] == "body_map" and node["saveTo"] == "painSubRegion"
        for option in node["hotspots"]
    }
    boolean_writers = set()
    boolean_references = set()
    for layer in payloads:
        for node in layer["nodes"].values():
            for key, value in node.get("contextUpdates", {}).items():
                if isinstance(value, bool):
                    boolean_writers.add(key)
            if node["type"] != "context_eval":
                continue
            seen = set()
            for rule in node["rules"]:
                condition = rule["condition"]
                assert condition not in seen and "default" not in seen, node["id"]
                seen.add(condition)
                boolean_references.update(
                    re.findall(r"(\w+)\s*(?:==|!=)\s*(?:true|false)", condition)
                )
                for key, value in re.findall(r"(\w+)\s*==\s*'([^']+)'", condition):
                    if key in enums:
                        assert value in enums[key], (node["id"], key, value)
                for value, key in re.findall(r"'([^']+)'\s+in\s+(\w+)", condition):
                    if key in enums:
                        assert value in enums[key], (node["id"], key, value)
    assert boolean_references <= boolean_writers


def test_context_rules_can_match_before_later_rules() -> None:
    import itertools
    import json
    import re
    from pathlib import Path

    root = Path(__file__).resolve().parents[3] / "data"
    paths = [
        root / "layer0.json",
        *root.glob("shoulder/*.json"),
        *root.glob("elbow/*.json"),
        *root.glob("wrist/*.json"),
        *root.glob("neck/*.json"),
    ]
    for path in paths:
        for node in json.loads(path.read_text())["nodes"].values():
            if node["type"] != "context_eval":
                continue
            rules = node["rules"]
            expressions = " || ".join(
                rule["condition"] for rule in rules if rule["condition"] != "default"
            )
            domains = {}
            memberships = {}
            for key, value in re.findall(r"(\w+)\s*==\s*'([^']+)'", expressions):
                domains.setdefault(key, set()).update((value, "__other__"))
            for key in re.findall(r"(\w+)\s*==\s*(?:true|false)", expressions):
                domains[key] = {True, False}
            for value, key in re.findall(r"'([^']+)'\s+in\s+(\w+)", expressions):
                memberships.setdefault(key, set()).add(value)
            for key, values in memberships.items():
                values = list(values)
                domains[key] = [
                    list(combo)
                    for size in range(len(values) + 1)
                    for combo in itertools.combinations(values, size)
                ]
            for key in re.findall(r"missing\((\w+)\)", expressions):
                domains.setdefault(key, {"__set__"}).add(None)
            keys = list(domains)
            reached = set()
            for values in itertools.product(*(domains[key] for key in keys)):
                context = {key: value for key, value in zip(keys, values) if value is not None}
                for index, rule in enumerate(rules):
                    if (
                        DecisionTree._evaluate_condition(rule["condition"], context)
                        is True
                    ):
                        reached.add(index)
                        break
            assert reached == set(range(len(rules))), (path, node["id"], reached)


def test_elbow_hotspots_share_intake_and_triage() -> None:
    tree = DecisionTree()
    for hotspot, expected in {
        "outer_elbow": "E3000",
        "inner_elbow": "E240",
        "front_elbow": "E501",
        "back_elbow": "E504",
        "elbow_to_fingers": "E310",
    }.items():
        context: dict[str, str | list[str] | bool] = {}
        assert evaluate_step(tree, "0100", answer="elbow", session_state=context).id == "0120"
        assert evaluate_step(tree, "0120", answer=hotspot, session_state=context).id == "0200_elbow"
        profile = {"ageGroup": "adult", "onsetType": "gradual", "duration": "under_6w", "healthHistory": ["repetitive_grip"]}
        assert evaluate_step(tree, "0200_elbow", profile=profile, session_state=context).id == "E100"
        assert context["healthHistory"] == ["repetitive_grip"]
        assert evaluate_step(tree, "E100", selected_red_flags=[], session_state=context).id == "E200"
        assert evaluate_step(tree, "E200", answer="2", session_state=context).id == "E210"
        assert evaluate_step(tree, "E210", answer="2", session_state=context).id == "E220"
        assert evaluate_step(tree, "E220", answer="1", session_state=context).id == expected
    assert evaluate_step(tree, "E240", answer="2").id == "E3500"
    assert evaluate_step(tree, "E220", answer="1", session_state={}).id == "E235"
    assert evaluate_step(tree, "E220", answer="1", session_state={"painSubRegion": "unknown"}).id == "E311"


def test_elbow_safety_prioritizes_urgent_flags_and_minor_referral() -> None:
    tree = DecisionTree()
    context: dict[str, str | list[str] | bool] = {"ageGroup": "under_18"}
    assert evaluate_step(tree, "E100", selected_red_flags=["E112", "E115"], session_state=context).id == "E999"
    assert evaluate_step(tree, "E100", selected_red_flags=["E112"], session_state=context).id == "E998"
    assert evaluate_step(tree, "E100", selected_red_flags=[], session_state=context).id == "E998"


def test_elbow_condition_routes_and_retrieval_labels() -> None:
    from rag.response_generator import _retrieval_condition

    from decision_tree.models import DiagnosisNode

    tree = DecisionTree()
    assert evaluate_step(tree, "E310", answer="1").id == "E313"
    assert evaluate_step(tree, "E313", answer="1").id == "E314"
    mild = evaluate_step(tree, "E314", answer="2")
    severe = evaluate_step(tree, "E314", answer="1")
    assert isinstance(mild, DiagnosisNode) and mild.id == "E312"
    assert isinstance(severe, DiagnosisNode) and severe.id == "E315"
    assert "specialist" in " ".join(severe.next_steps or ())
    assert "splint" not in " ".join(mild.next_steps or ())
    for node, answer, label in [
        ("E314", "2", "Cubital Tunnel Syndrome"),
        ("E504", "1", "Olecranon Bursitis"),
        ("E504", "2", "Distal Triceps Tendinopathy"),
    ]:
        result = evaluate_step(tree, node, answer=answer)
        assert isinstance(result, DiagnosisNode) and result.next_steps and not result.handoff
        assert _retrieval_condition(result) == label
    assert evaluate_step(tree, "E504", answer="4").id == "E320"
    assert evaluate_step(tree, "E504", answer="3").id == "E501"


def test_elbow_safety_flags_and_patient_copy() -> None:
    import re

    from decision_tree.models import (
        BodyMapNode,
        DiagnosisNode,
        PatientProfileNode,
        RouterNode,
        ScreeningNode,
    )

    tree = DecisionTree()
    screen = tree.get_node("E100")
    assert isinstance(screen, ScreeningNode)
    assert {flag.next_node_id for flag in screen.red_flags} == {"E999", "E998"}
    for flag in screen.red_flags:
        result = evaluate_step(tree, screen.id, selected_red_flags=[flag.id], session_state={})
        assert isinstance(result, DiagnosisNode) and result.id == flag.next_node_id
    for subregion in ("front_elbow", "back_elbow"):
        context: dict[str, str | list[str] | bool] = {"painSubRegion": subregion, "ageGroup": "adult"}
        assert evaluate_step(tree, "E100", selected_red_flags=[], session_state=context).id == "E200"
        assert evaluate_step(tree, "E200", answer="2", session_state=context).id == "E210"
        assert evaluate_step(tree, "E210", answer="2", session_state=context).id == "E220"
        assert evaluate_step(tree, "E220", answer="1", session_state=context).id == (
            "E501" if subregion == "front_elbow" else "E504"
        )

    nodes = [tree.get_node(node_id) for node_id in ("0120", "0200_elbow", "0810")]
    for layer_id in ("elbow_1", "elbow_3", "elbow_4"):
        layer = tree.get_layer(layer_id)
        assert all(node.type != "questionnaire_eval" for node in layer.nodes.values())
        nodes.extend(layer.nodes.values())
    banned = re.compile(r"—|\b(?:likely|probable|possible|favored|suspected)\b", re.IGNORECASE)
    for node in nodes:
        data = node.model_dump(mode="json", by_alias=True, exclude_none=True)
        text = [data[key] for key in ("patientTitle", "questionText", "patientText", "primaryDiagnosis") if key in data]
        text.extend(choice["label"] for choice in data.get("options", []))
        if isinstance(node, PatientProfileNode):
            text.extend(choice.label for field in node.fields for choice in field.options)
        if isinstance(node, BodyMapNode):
            text.extend(hotspot.label for hotspot in node.hotspots)
        if isinstance(node, RouterNode):
            text.extend(rule["label"] for rule in data["rules"] if "label" in rule)
        assert all(not banned.search(item) for item in text), node.id


def test_wrist_screening_priority_and_plain_language() -> None:
    import re

    from decision_tree.models import BodyMapNode, PatientProfileNode, ScreeningNode

    tree = DecisionTree()
    screening = tree.get_node("W100")
    assert isinstance(screening, ScreeningNode)
    assert {flag.next_node_id for flag in screening.red_flags} == {"W999", "W998"}
    for flag in screening.red_flags:
        assert "\n" not in flag.text
        assert evaluate_step(tree, "W100", selected_red_flags=[flag.id], session_state={}).id == flag.next_node_id
    minor: dict[str, str | list[str] | bool] = {"ageGroup": "under_18"}
    assert evaluate_step(tree, "W100", selected_red_flags=["W111", "W101"], session_state=minor).id == "W999"
    assert evaluate_step(tree, "W100", selected_red_flags=[], session_state=minor).id == "W998"

    hotspots = tree.get_node("0130")
    profile = tree.get_node("0200_wrist")
    assert isinstance(hotspots, BodyMapNode) and isinstance(profile, PatientProfileNode)
    assert all(4 <= len(spot.label.split()) <= 7 for spot in hotspots.hotspots)
    fields = {field.key: {option.value for option in field.options} for field in profile.fields}
    assert fields == {
        "ageGroup": {"under_18", "adult"},
        "onsetType": {"sudden", "gradual"},
        "duration": {"under_6w", "6_to_12w", "over_12w"},
        "healthHistory": {"pregnancy_postpartum", "metabolic_or_thyroid", "prior_injury", "repetitive_grip", "smoking", "none"},
    }
    banned = re.compile(r"—|\b(?:likely|probable|possible|favored|suspected|tenosynovitis|paresthesia|radiculopathy|carpometacarpal|thenar|subluxation)\b", re.IGNORECASE)
    for node in tree.get_layer("wrist_1").nodes.values():
        data = node.model_dump(mode="json", by_alias=True, exclude_none=True)
        text = [data[key] for key in ("patientTitle", "questionText", "patientText", "primaryDiagnosis") if key in data]
        labels = [option["label"] for option in data.get("options", [])]
        assert all(4 <= len(label.split()) <= 8 for label in labels), node.id
        assert all(not banned.search(line) for line in text + labels), node.id


def test_wrist_layer3_copy() -> None:
    import re

    tree = DecisionTree()
    banned = re.compile(r"—|\b(?:likely|probable|possible|favored|suspected)\b", re.IGNORECASE)
    for node in tree.get_layer("wrist_3").nodes.values():
        data = node.model_dump(mode="json", by_alias=True, exclude_none=True)
        if node.type in {"question", "self_test"}:
            question = data["questionText"]
            assert question.endswith("?") and question.count("?") == 1, node.id
            steps = data["patientText"].splitlines()
            assert 2 <= len(steps) <= 3, node.id
            assert all(step.startswith(f"{i}. ") for i, step in enumerate(steps, 1)), node.id
        labels = [option["label"] for option in data.get("options", [])]
        assert all(4 <= len(label.split()) <= 8 for label in labels), node.id
        copy = [data[key] for key in ("title", "patientTitle", "patientText", "questionText", "primaryDiagnosis") if key in data]
        assert all(not banned.search(line) for line in copy + labels), node.id


def test_wrist_layer4_patient_copy_and_no_questionnaire() -> None:
    import re

    tree = DecisionTree()
    banned = re.compile(r"—|\b(?:likely|probable|possible|favored|suspected|quickdash|fabq)\b", re.IGNORECASE)
    for layer_id in ("wrist_1", "wrist_3", "wrist_4"):
        for node in tree.get_layer(layer_id).nodes.values():
            assert node.type != "questionnaire_eval", node.id
            data = node.model_dump(mode="json", by_alias=True, exclude_none=True)
            copy = [data[k] for k in ("patientTitle", "questionText", "patientText", "primaryDiagnosis") if k in data]
            copy.extend(option["label"] for option in data.get("options", []))
            if layer_id == "wrist_4" and node.type == "diagnosis":
                assert "handoff" not in data and 3 <= len(data["nextSteps"]) <= 4, node.id
                copy.extend(data["nextSteps"])
            assert all(not banned.search(text) for text in copy), node.id


@pytest.mark.parametrize(("duration", "expected"), [
    ("under_6w", "W4830"), ("6_to_12w", "W4830"), ("over_12w", "W4920"), (None, "W4830"),
])
def test_indeterminate_wrist_duration(duration: str | None, expected: str) -> None:
    context: dict[str, str | list[str] | bool] = {} if duration is None else {"duration": duration}
    assert evaluate_step(DecisionTree(), "W3960", session_state=context).id == expected
