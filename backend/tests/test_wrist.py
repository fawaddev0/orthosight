"""Wrist registration, triage, and state propagation tests."""

from decision_tree.core import DecisionTree, evaluate_step


def test_wrist_load_and_state_updates() -> None:
    tree = DecisionTree()
    assert tree.get_layer("wrist_1").root_node_id == "W100"
    context: dict[str, str | list[str] | bool] = {}
    assert evaluate_step(tree, "W2918", session_state=context).id == "W3000"
    assert context["systemicCtsRisk"] is True
    assert context["pacingTrack"] == "calm_first"


import pytest


def profile(
    region: str = "palm_wrist_fingers",
    history: list[str] | None = None,
    side: str = "right",
) -> dict[str, str | list[str] | bool]:
    return {
        "painSubRegion": region,
        "ageGroup": "30_to_39",
        "sex": "male",
        "affectedSide": side,
        "onsetType": "gradual",
        "duration": "under_6w",
        "nightPain": "no",
        "healthHistory": history or ["none"],
    }


def test_wrist_screening_and_red_flags() -> None:
    tree = DecisionTree()
    assert evaluate_step(tree, "W100", selected_red_flags=["W101"]).id == "W999"
    assert evaluate_step(tree, "W110", selected_red_flags=["W111"]).id == "W998"
    assert evaluate_step(tree, "W110", selected_red_flags=[] , session_state={"ageGroup":"under_18"}).id == "W998"
    for region in ("pinky_side_wrist", "back_center_wrist"):
        assert (
            evaluate_step(
                tree, "W110", selected_red_flags=[], session_state=profile(region)
            ).id
            == "W500"
        )
    assert evaluate_step(tree, "W200", answer="1").id == "W300"
    assert evaluate_step(tree, "W210", answer="1").id == "W310"


def run_wrist(
    tree: DecisionTree,
    region: str,
    history: list[str],
    side: str = "right",
    fabq: dict[int, int] | None = None,
) -> dict[str, str | list[str] | bool]:
    context: dict[str, str | list[str] | bool] = {}
    assert (
        evaluate_step(tree, "0100", answer="wrist", session_state=context).id == "0130"
    )
    assert (
        evaluate_step(tree, "0130", answer=region, session_state=context).id == "0200"
    )
    assert (
        evaluate_step(
            tree,
            "0200",
            profile={"ageGroup": "30_to_39", "sex": "male", "affectedSide": side},
            session_state=context,
        ).id
        == "0210"
    )
    assert (
        evaluate_step(
            tree,
            "0210",
            profile={
                "onsetType": "gradual",
                "duration": "under_6w",
                "nightPain": "no",
                "healthHistory": history,
            },
            session_state=context,
        ).id
        == "0820"
    )
    assert evaluate_step(tree, "0820", session_state=context).id == "W100"
    assert (
        evaluate_step(tree, "W100", selected_red_flags=[], session_state=context).id
        == "W110"
    )
    assert (
        evaluate_step(tree, "W110", selected_red_flags=[], session_state=context).id
        == "W200"
    )
    for node, answer, target in [
        ("W200", "2", "W210"),
        ("W210", "2", "W220"),
        ("W220", "2", "W400" if region == "palm_wrist_fingers" else "W240"),
    ]:
        assert (
            evaluate_step(tree, node, answer=answer, session_state=context).id == target
        )
    if region == "thumb_side_wrist":
        assert (
            evaluate_step(tree, "W240", answer="2", session_state=context).id == "W410"
        )
    bridge = "W400" if region == "palm_wrist_fingers" else "W410"
    question = "W2000" if region == "palm_wrist_fingers" else "W2100"
    assert evaluate_step(tree, bridge, session_state=context).id == question
    result = evaluate_step(
        tree, question, fabq_answers=fabq or {}, session_state=context
    )
    assert result is not None and result.id.startswith("W29")
    assert evaluate_step(tree, result.id, session_state=context).id == (
        "W3000" if region == "palm_wrist_fingers" else "W3500"
    )
    return context


def finish_cts(tree: DecisionTree, context: dict[str, str | list[str] | bool]) -> str:
    for node, answer, target in [
        ("W3000", "1", "W3050"),
        ("W3050", "1", "W3100"),
        ("W3100", "1", "W3400"),
        ("W3400", "1", "W3910"),
    ]:
        assert (
            evaluate_step(tree, node, answer=answer, session_state=context).id == target
        )
    assert evaluate_step(tree, "W3910", session_state=context).id == "W4100"
    assert (
        evaluate_step(
            tree,
            "W4100",
            quickdash_answers={i: 1 for i in range(1, 12)},
            session_state=context,
        ).id
        == "W4110"
    )
    return evaluate_step(tree, "W4110", answer="1", session_state=context).id


def finish_dqt(tree: DecisionTree, context: dict[str, str | list[str] | bool]) -> str:
    for node, answer, target in [
        ("W3500", "1", "W3550"),
        ("W3550", "1", "W3650"),
        ("W3650", "1", "W3750"),
        ("W3750", "1", "W3970"),
    ]:
        assert (
            evaluate_step(tree, node, answer=answer, session_state=context).id == target
        )
    assert evaluate_step(tree, "W3970", session_state=context).id == "W4400"
    assert (
        evaluate_step(
            tree,
            "W4400",
            quickdash_answers={i: 1 for i in range(1, 12)},
            session_state=context,
        ).id
        == "W4410"
    )
    return evaluate_step(tree, "W4410", answer="1", session_state=context).id


def test_standard_cts_and_dqt_paths() -> None:
    tree = DecisionTree()
    assert finish_cts(tree, run_wrist(tree, "palm_wrist_fingers", ["none"])) == "W4810"
    assert finish_dqt(tree, run_wrist(tree, "thumb_side_wrist", ["none"])) == "W4820"


@pytest.mark.parametrize(
    ("history", "side"),
    [(["none"], "both"), (["thyroid"], "right"), (["pregnancy_postpartum"], "right")],
)
def test_cts_systemic_risk_track(history: list[str], side: str) -> None:
    tree = DecisionTree()
    assert (
        finish_cts(tree, run_wrist(tree, "palm_wrist_fingers", history, side))
        == "W4818"
    )


@pytest.mark.parametrize("history", [["diabetes"], ["prior_injury"]])
def test_dqt_persistence_risk_track(history: list[str]) -> None:
    tree = DecisionTree()
    assert finish_dqt(tree, run_wrist(tree, "thumb_side_wrist", history)) == "W4828"


def test_weakness_specific_referrals() -> None:
    tree = DecisionTree()
    assert evaluate_step(tree, "W3400", answer="2").id == "W3940"
    assert evaluate_step(tree, "W3940").id == "W4925"
    assert evaluate_step(tree, "W3750", answer="2").id == "W3990"
    assert evaluate_step(tree, "W3990").id == "W4930"


def test_chronic_and_failed_care_and_quickdash_boundary() -> None:
    tree = DecisionTree()
    assert (
        evaluate_step(
            tree,
            "W4300",
            quickdash_answers={i: 1 for i in range(1, 12)},
            session_state={"duration": "over_12w"},
        ).id
        == "W4920"
    )
    for node in ("W4100", "W4400", "W4300"):
        assert tree.get_next_node(node, eval_scores={"score": 45}).id == "W4920"
    for node in ("W4110", "W4115", "W4410", "W4415"):
        assert evaluate_step(tree, node, answer="2").id == "W4920"


def test_high_fabq_does_not_mask_systemic_risk() -> None:
    tree = DecisionTree()
    context = run_wrist(
        tree, "palm_wrist_fingers", ["diabetes"], fabq={2: 6, 3: 6, 4: 6}
    )
    assert context["highFABQ"] is True
    assert context["systemicCtsRisk"] is True
    assert finish_cts(tree, context) == "W4818"
    context = run_wrist(tree, "thumb_side_wrist", ["diabetes"], fabq={2: 6, 3: 6, 4: 6})
    assert context["higherPersistenceRisk"] is True
    assert finish_dqt(tree, context) == "W4828"


def test_api_applies_context_updates_only_to_current_session() -> None:
    from api.main import DecisionTreeRequest, decision_tree, get_decision_tree

    before = decision_tree.patient_context.copy()
    context = profile(history=["diabetes"])
    response = get_decision_tree(
        DecisionTreeRequest(nodeId="W2000", fabqAnswers={}, patientContext=context)
    )
    assert response.next_node is not None and response.next_node.id == "W2918"
    assert decision_tree.patient_context == before
    response = get_decision_tree(
        DecisionTreeRequest(nodeId="W2918", patientContext=response.patient_context)
    )
    assert response.next_node is not None and response.next_node.id == "W3000"
    assert response.patient_context["systemicCtsRisk"] is True
    assert decision_tree.patient_context == before


@pytest.mark.parametrize(
    ("node_id", "target"),
    [("W4120", "W4818"), ("W4125", "W4818"), ("W4420", "W4828"), ("W4425", "W4828")],
)
def test_risk_flags_route_all_quickdash_tracks(node_id: str, target: str) -> None:
    tree = DecisionTree()
    context: dict[str, str | list[str] | bool] = {
        "systemicCtsRisk": "true",
        "higherPersistenceRisk": "true",
        "highFABQ": "true",
        "pacingTrack": "calm_first",
        "affectedSide": "right",
        "healthHistory": ["none"],
        "nightPain": "no",
        "onsetType": "gradual",
    }
    assert tree.get_next_node(node_id, patient_context=context).id == target
