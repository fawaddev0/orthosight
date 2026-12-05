"""Regression tests for elbow routing and safety triage."""

import pytest

from decision_tree.core import DecisionTree, evaluate_step
from decision_tree.models import DiagnosisNode


@pytest.fixture
def tree() -> DecisionTree:
    return DecisionTree()


def test_elbow_triage_and_priority(tree: DecisionTree) -> None:
    assert evaluate_step(tree, "E100", selected_red_flags=["E101"]).id == "E999"
    assert evaluate_step(tree, "E120", selected_red_flags=[], session_state={"ageGroup": "under_18"}).id == "E998"
    assert evaluate_step(tree, "E220", answer="2").id == "E320"


@pytest.mark.parametrize("region", ["front_elbow", "back_elbow"])
def test_fast_exit(tree: DecisionTree, region: str) -> None:
    assert (
        evaluate_step(
            tree, "E120", selected_red_flags=[], session_state={"painSubRegion": region, "ageGroup": "30_to_39"}
        ).id
        == "E500"
    )


def test_location_fallback_and_outer(tree: DecisionTree) -> None:
    assert (
        evaluate_step(
            tree, "E220", answer="1", session_state={"painSubRegion": "outer_elbow"}
        ).id
        == "E400"
    )
    assert evaluate_step(tree, "E220", answer="1", session_state={}).id == "E230"
    assert (
        evaluate_step(tree, "E120", selected_red_flags=[], session_state={}).id
        == "E150"
    )


def test_selfie_positive_partial_and_wrist_weakness(tree: DecisionTree) -> None:
    assert evaluate_step(tree, "E3000", answer="1").id == "E3101"
    assert evaluate_step(tree, "E3101", answer="3").id == "E3200"
    assert evaluate_step(tree, "E3200", answer="1").id == "E3400"
    node = evaluate_step(tree, "E3400", answer="2", session_state={"nightPain": "no"})
    assert (
        isinstance(node, DiagnosisNode) and node.id == "E3940" and node.handoff is None
    )


def test_medial_nerve_and_weakness(tree: DecisionTree) -> None:
    node = evaluate_step(tree, "E3700", answer="2")
    assert (
        isinstance(node, DiagnosisNode) and node.id == "E3990" and node.handoff is None
    )
    assert evaluate_step(tree, "E3710", answer="2").id == "E3940"


def test_chronic_and_timeline(tree: DecisionTree) -> None:
    answers = {i: 1 for i in range(1, 12)}
    assert (
        evaluate_step(
            tree,
            "E4300",
            quickdash_answers=answers,
            session_state={"duration": "over_12w"},
        ).id
        == "E4920"
    )
    assert (
        evaluate_step(
            tree,
            "E4300",
            quickdash_answers=answers,
            session_state={"duration": "under_6w"},
        ).id
        == "E4830"
    )
    assert (
        evaluate_step(tree, "E4300", quickdash_answers=answers, session_state={}).id
        == "E4310"
    )
    assert evaluate_step(tree, "E4110", answer="2").id == "E4920"
    assert evaluate_step(tree, "E4410", answer="2").id == "E4920"


def test_fabq_high_routes_to_gentle_checks(tree: DecisionTree) -> None:
    assert evaluate_step(tree, "E2920").id == "E3001"
    assert evaluate_step(tree, "E2971").id == "E3501"


def test_fabq_score_boundary_and_starting_guidance(tree: DecisionTree) -> None:
    context: dict[str, str | list[str] | bool] = {}
    answers = {6: 6, 7: 6, 9: 6, 10: 6, 11: 6, 12: 4, 15: 0}
    result = evaluate_step(tree, "E2410", fabq_answers=answers, session_state=context)
    assert result.id == "E2910"
    assert context["highFABQ"] is False
    answers[12] = 5
    result = evaluate_step(tree, "E2410", fabq_answers=answers, session_state=context)
    assert result.id == "E2920"
    assert context["highFABQ"] is True
    assert evaluate_step(tree, "E4110", answer="1", session_state=context).id == "E4811"


def test_intake_preserves_sudden_and_metabolic_risk(tree: DecisionTree) -> None:
    context: dict[str, str | list[str] | bool] = {}
    evaluate_step(
        tree,
        "0210",
        profile={
            "onsetType": "sudden",
            "duration": "under_6w",
            "nightPain": "no",
            "healthHistory": ["diabetes"],
        },
        session_state=context,
    )
    assert context["acuteOverload"] is True
    assert context["elevatedRisk"] is True
    assert evaluate_step(tree, "E2000", session_state=context).id == "E2410"


def test_medial_weakness_referral_includes_medial_presentation(
    tree: DecisionTree,
) -> None:
    result = evaluate_step(tree, "E3710", answer="2")
    assert isinstance(result, DiagnosisNode)
    assert "outer" not in (result.patient_title or "").lower()
    assert any("nerve" in text.lower() for text in result.clinical_differentials or ())


def test_overload_and_metabolic_risk_affect_starting_plan(tree: DecisionTree) -> None:
    context: dict[str, str | list[str] | bool] = {
        "highFABQ": False,
        "acuteOverload": True,
        "elevatedRisk": True,
        "nightPain": "no", "onsetType": "gradual",
    }
    assert evaluate_step(tree, "E4110", answer="1", session_state=context).id == "E4811"
    context["acuteOverload"] = False
    assert evaluate_step(tree, "E4410", answer="1", session_state=context).id == "E4821"
    context["elevatedRisk"] = False
    assert evaluate_step(tree, "E4110", answer="1", session_state=context).id == "E4810"


def test_graph_reachability_and_non_noop() -> None:
    import json
    from pathlib import Path

    root = Path(__file__).resolve().parents[2] / "data"
    paths = [
        root / "layer0.json",
        *sorted((root / "shoulder").glob("*.json")),
        *sorted((root / "elbow").glob("*.json")),
        *sorted((root / "wrist").glob("*.json")),
    ]
    nodes = {
        key: node
        for path in paths
        for key, node in json.loads(path.read_text())["nodes"].items()
    }

    def targets(node: dict[str, object]) -> list[str]:
        result: list[str] = []
        for key in ("nextNodeId", "defaultNextNodeId"):
            if key in node:
                result.append(node[key])
        for key in ("hotspots", "redFlags", "options", "rules"):
            result.extend(item["nextNodeId"] for item in node.get(key, []))
        if "handoff" in node:
            result.append(node["handoff"]["nextNodeId"])
        return result

    visited: set[str] = set()
    pending = ["0100"]
    while pending:
        node_id = pending.pop()
        if node_id not in visited:
            assert node_id in nodes
            visited.add(node_id)
            pending.extend(targets(nodes[node_id]))
    assert visited == set(nodes)
    for node in nodes.values():
        if node["type"] in ("question", "self_test"):
            assert len({item["nextNodeId"] for item in node["options"]}) > 1, node["id"]


def test_questionnaires_have_valid_item_scales() -> None:
    import json
    from pathlib import Path

    root = Path(__file__).resolve().parents[2] / "data" / "questionnaires"
    for filename, expected_items, limits in [
        ("fabq.json", 16, (0, 6)),
        ("quickdash.json", 11, (1, 5)),
    ]:
        data = json.loads((root / filename).read_text())
        assert (data["scale"]["min"], data["scale"]["max"]) == limits
        assert [item["id"] for item in data["items"]] == list(
            range(1, expected_items + 1)
        )
        assert all(item["text"] for item in data["items"])


def test_manual_fabq_choice_persists_fear_profile(tree: DecisionTree) -> None:
    context: dict[str, str | list[str] | bool] = {}
    assert (
        tree.get_next_node("E2410", answer="1", patient_context=context).id == "E2920"
    )
    assert context["highFABQ"] is True
    assert evaluate_step(tree, "E4110", answer="1", session_state=context).id == "E4811"


def test_direct_api_elbow_context_and_exclusivity() -> None:
    from fastapi import HTTPException

    from api.main import DecisionTreeRequest, get_decision_tree

    response = get_decision_tree(
        DecisionTreeRequest(
            nodeId="E120",
            selectedRedFlags=[],
            patientContext={"painSubRegion": "front_elbow", "ageGroup": "30_to_39"},
        )
    )
    assert response.next_node is not None and response.next_node.id == "E500"
    with pytest.raises(HTTPException) as error:
        get_decision_tree(
            DecisionTreeRequest(
                nodeId="0210",
                profile={
                    "onsetType": "sudden",
                    "duration": "under_6w",
                    "nightPain": "no",
                    "healthHistory": ["none", "diabetes"],
                },
            )
        )
    assert error.value.status_code == 422


def test_conflicting_health_history_in_context_rejected(tree: DecisionTree) -> None:
    from decision_tree.exceptions import InvalidChoiceError

    with pytest.raises(InvalidChoiceError):
        evaluate_step(
            tree,
            "E2000",
            session_state={
                "onsetType": "gradual",
                "healthHistory": ["none", "diabetes"],
            },
        )


@pytest.mark.parametrize(
    "node_id,standard", [("E4100", "E4110"), ("E4400", "E4410"), ("E4300", "E4310")]
)
def test_quickdash_referral_boundary(
    tree: DecisionTree, node_id: str, standard: str
) -> None:
    assert tree.get_next_node(node_id, eval_scores={"score": 44.99}).id == standard
    assert tree.get_next_node(node_id, eval_scores={"score": 45}).id == "E4920"


def test_end_to_end_elbow_path_retains_profile(tree: DecisionTree) -> None:
    context: dict[str, str | list[str] | bool] = {}
    assert (
        evaluate_step(tree, "0100", answer="elbow", session_state=context).id == "0120"
    )
    assert (
        evaluate_step(tree, "0120", answer="outer_elbow", session_state=context).id
        == "0200"
    )
    assert (
        evaluate_step(
            tree,
            "0200",
            profile={
                "ageGroup": "30_to_39",
                "sex": "prefer_not_to_say",
                "affectedSide": "right",
            },
            session_state=context,
        ).id
        == "0210"
    )
    assert (
        evaluate_step(
            tree,
            "0210",
            profile={
                "onsetType": "sudden",
                "duration": "under_6w",
                "nightPain": "no",
                "healthHistory": ["diabetes"],
            },
            session_state=context,
        ).id
        == "0810"
    )
    assert evaluate_step(tree, "0810", session_state=context).id == "E100"
    for node, next_id in [("E100", "E110"), ("E110", "E120"), ("E120", "E200")]:
        assert (
            evaluate_step(tree, node, selected_red_flags=[], session_state=context).id
            == next_id
        )
    for node, answer, next_id in [
        ("E200", "2", "E210"),
        ("E210", "2", "E220"),
        ("E220", "1", "E400"),
    ]:
        assert (
            evaluate_step(tree, node, answer=answer, session_state=context).id
            == next_id
        )
    assert evaluate_step(tree, "E400", session_state=context).id == "E2410"
    assert (
        evaluate_step(
            tree, "E2410", fabq_answers={2: 6, 3: 6, 4: 6}, session_state=context
        ).id
        == "E2920"
    )
    assert evaluate_step(tree, "E2920", session_state=context).id == "E3001"
    for node, answer, next_id in [
        ("E3001", "1", "E3101"),
        ("E3101", "3", "E3200"),
        ("E3200", "1", "E3400"),
        ("E3400", "1", "E3910"),
    ]:
        assert (
            evaluate_step(tree, node, answer=answer, session_state=context).id
            == next_id
        )
    assert evaluate_step(tree, "E3910", session_state=context).id == "E4100"
    assert (
        evaluate_step(
            tree,
            "E4100",
            quickdash_answers={i: 1 for i in range(1, 12)},
            session_state=context,
        ).id
        == "E4110"
    )
    assert evaluate_step(tree, "E4110", answer="1", session_state=context).id == "E4811"
