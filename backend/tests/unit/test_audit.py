"""Regression tests for cross-region assessment safety."""

from decision_tree.core import DecisionTree, evaluate_step


def test_under_18_automatic_triage() -> None:
    tree = DecisionTree()
    for node, expected in [("E120", "E998"), ("W110", "W998")]:
        context: dict[str, str | list[str]] = {
            "ageGroup": "under_18",
            "painSubRegion": "outer_elbow",
        }
        assert (
            evaluate_step(tree, node, selected_red_flags=[], session_state=context).id
            == expected
        )


def test_elbow_boolean_risk_flags_and_severity_threshold() -> None:
    tree = DecisionTree()
    context = {"onsetType": "sudden", "healthHistory": ["diabetes"], "nightPain": "no"}
    result = evaluate_step(tree, "E2920", session_state=context)
    assert result is not None
    assert context["highFABQ"] is True
    assert tree.get_next_node("E4100", eval_scores={"score": 45}).id == "E4920"


def test_single_positive_outer_and_inner_are_indeterminate() -> None:
    tree = DecisionTree()
    for node, answer, target in [
        ("E3000", "1", "E3101"),
        ("E3101", "2", "E3201"),
        ("E3201", "2", "E3251"),
        ("E3251", "2", "E3402"),
        ("E3402", "1", "E3950"),
    ]:
        assert evaluate_step(tree, node, answer=answer).id == target
    for node, answer, target in [
        ("E3500", "3", "E3600"),
        ("E3600", "2", "E3651"),
        ("E3651", "3", "E3701"),
        ("E3701", "1", "E3711"),
        ("E3711", "1", "E3960"),
    ]:
        assert evaluate_step(tree, node, answer=answer).id == target


def test_shoulders_chronicity_and_wrist_combined_risk() -> None:
    tree = DecisionTree()
    assert (
        evaluate_step(
            tree,
            "4300",
            profile={"irritabilityLevel": "severe_unable"},
            session_state={"duration": "over_12w"},
        ).id
        == "4920"
    )
    c = {"affectedSide": "right", "healthHistory": ["diabetes"]}
    assert (
        evaluate_step(
            tree, "W2000", fabq_answers={2: 6, 3: 6, 4: 6}, session_state=c
        ).id
        == "W2928"
    )
    assert evaluate_step(tree, "W2928", session_state=c).id == "W3000"
    assert c["highFABQ"] is True and c["systemicCtsRisk"] is True
    c = {"healthHistory": ["diabetes"]}
    assert (
        evaluate_step(
            tree, "W2100", fabq_answers={2: 6, 3: 6, 4: 6}, session_state=c
        ).id
        == "W2978"
    )
    assert evaluate_step(tree, "W2978", session_state=c).id == "W3500"
    assert c["highFABQ"] is True and c["higherPersistenceRisk"] is True


def test_full_graph_contracts() -> None:
    import json
    from pathlib import Path

    root = Path(__file__).resolve().parents[3] / "data"
    paths = [
        root / "layer0.json",
        *root.glob("shoulder/*.json"),
        *root.glob("elbow/*.json"),
        *root.glob("wrist/*.json"),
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
    assert visited == set(nodes)
    for node in nodes.values():
        if node["type"] == "context_eval":
            assert node.get("options") or node["id"] == "2000", node["id"]
            assert all("missing(" not in x["condition"] for x in node["rules"])
        if node["type"] == "self_test":
            assert node.get("media"), node["id"]
        if node["type"] in ("question", "self_test"):
            assert len({x["nextNodeId"] for x in node["options"]}) > 1, node["id"]
        if node["type"] == "diagnosis" and not node.get("handoff"):
            assert "nextSteps" in node and "clinicalDifferentials" in node, node["id"]
        if node["type"] == "screening":
            assert not (
                {x["nextNodeId"][-3:] for x in node["redFlags"]} >= {"998", "999"}
            ), node["id"]
    assert {"E4811", "E4821", "W2928", "W2978", "W998"} <= visited


def test_all_outer_positive_counts() -> None:
    from itertools import product

    tree = DecisionTree()
    for selfie, cluster, middle, stretch in product([False, True], repeat=4):
        node = evaluate_step(tree, "E3000", answer="1" if selfie else "2")
        node = evaluate_step(tree, node.id, answer="1" if cluster else "2")
        node = evaluate_step(tree, node.id, answer="1" if middle else "2")
        used_stretch = node.id.startswith("E325")
        if used_stretch:
            node = evaluate_step(tree, node.id, answer="1" if stretch else "2")
        total = sum((selfie, cluster, middle, stretch if used_stretch else False))
        assert node.id in {"E3400", "E3401", "E3402"}
        node = evaluate_step(tree, node.id, answer="1")
        assert node.id == (
            "E3910" if total >= 3 else "E3930" if total == 2 else "E3950"
        ), (selfie, cluster, middle, stretch, total, node.id)


def test_all_inner_positive_counts() -> None:
    from itertools import product

    tree = DecisionTree()
    for cluster, resistance, stretch in product([False, True], repeat=3):
        node = evaluate_step(tree, "E3500", answer="1" if cluster else "2")
        node = evaluate_step(tree, node.id, answer="1" if resistance else "2")
        used_stretch = node.id.startswith("E365")
        if used_stretch:
            node = evaluate_step(tree, node.id, answer="1" if stretch else "3")
        total = sum((cluster, resistance, stretch if used_stretch else False))
        node = evaluate_step(tree, node.id, answer="1")
        node = evaluate_step(tree, node.id, answer="1")
        assert node.id == (
            "E3970" if total >= 3 else "E3980" if total == 2 else "E3960"
        ), (cluster, resistance, stretch, total, node.id)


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
            keys = list(domains)
            reached = set()
            for values in itertools.product(*(domains[key] for key in keys)):
                context = dict(zip(keys, values))
                for index, rule in enumerate(rules):
                    if (
                        DecisionTree._evaluate_condition(rule["condition"], context)
                        is True
                    ):
                        reached.add(index)
                        break
            assert reached == set(range(len(rules))), (path, node["id"], reached)
