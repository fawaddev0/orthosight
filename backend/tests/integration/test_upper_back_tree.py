"""Exercise the upper-back branch through the stateless HTTP contract."""

from collections.abc import Callable

import httpx
import pytest
from pydantic import ValidationError

from decision_tree import DecisionTree, InvalidLayerError
from decision_tree.models import Handoff

Post = Callable[[str, dict[str, object]], httpx.Response]
API = "/api/decision-tree"
OPT_IN = API + "?includeUpperBack=true"


def test_upper_back_entry(api_post: Post) -> None:
    assert all(
        h["value"] != "upper_back" for h in api_post(API, {}).json()["node"]["hotspots"]
    )
    choice = {"nodeId": "0100", "value": "upper_back"}
    assert api_post(API, choice).status_code == 422
    for path in (OPT_IN, OPT_IN + "&includeNeck=true"):
        root = api_post(path, {}).json()["node"]
        assert [
            h["nextNodeId"] for h in root["hotspots"] if h["value"] == "upper_back"
        ] == ["UB100"]
        neck = next(h for h in root["hotspots"] if h["value"] == "neck")
        assert "Upper Back" not in neck["label"]
        result = api_post(path, choice).json()
        assert result["nextNode"]["id"] == "UB100"
        assert result["patientContext"]["primaryRegion"] == "upper_back"


def test_upper_back_registry() -> None:
    tree = DecisionTree()
    for i in range(1, 5):
        assert tree.get_root_node(f"upper_back_{i}").id == f"UB{i}00"
    with pytest.raises(InvalidLayerError):
        tree.get_layer("upper_back_5")
    with pytest.raises(ValidationError):
        Handoff.model_validate({"nextLayer": "upper_back_5", "nextNodeId": "UB500"})


@pytest.mark.parametrize(
    ("flags", "target"),
    [
        ([], "UB110"),
        (["UB101"], "UB999"),
        (["UB102"], "UB999"),
        (["UB103"], "UB999"),
        (["UB104"], "UB999"),
        (["UB105"], "UB998"),
        (["UB106"], "UB998"),
        (["UB107"], "UB998"),
        (["UB108"], "UB998"),
        (["UB108", "UB101"], "UB999"),
        (["UB103", "UB107"], "UB999"),
    ],
)
def test_safety_priority(api_post: Post, flags: list[str], target: str) -> None:
    response = api_post(API, {"nodeId": "UB100", "selectedRedFlags": flags}).json()
    assert response["nextNode"]["id"] == target
    assert response["complete"] == bool(flags)
    assert response["diagnosis"] is None


@pytest.mark.parametrize(
    ("pattern", "function", "target"),
    [
        ("snap", "usual", "UB410"),
        ("uneven", "usual", "UB420"),
        ("sore", "usual", "UB430"),
        ("sustained", "usual", "UB440"),
        ("mixed", "usual", "UB450"),
        ("snap", "winging", "UB460"),
        ("sore", "weak", "UB470"),
        ("uneven", "unsure", "UB450"),
        ("sustained", "new_weakness", "UB4999"),
    ],
)
def test_upper_back_traversal(
    api_post: Post, pattern: str, function: str, target: str
) -> None:
    context = {"primaryRegion": "upper_back"}
    for node, answer, expected in [
        ("UB100", {"selectedRedFlags": []}, "UB110"),
        (
            "UB110",
            {
                "profile": {
                    "ageGroup": "adult",
                    "onsetType": "gradual",
                    "duration": "recent",
                }
            },
            "UB200",
        ),
        ("UB200", {"value": "local"}, "UB300"),
        (
            "UB300",
            {"profile": {"upperBackRange": "comfortable", "upperBackPattern": pattern}},
            "UB400",
        ),
        ("UB400", {"value": function}, target),
    ]:
        result = api_post(
            API, {"nodeId": node, "patientContext": context, **answer}
        ).json()
        assert result["nextNode"]["id"] == expected
        assert result["complete"] == (expected == target)
        assert result["diagnosis"] is None
        context = result["patientContext"]
    assert result["nextNode"]["type"] == "info"


@pytest.mark.parametrize(
    ("age", "onset", "duration", "target"),
    [
        ("under_18", "gradual", "recent", "UB160"),
        ("adult", "unclear", "recent", "UB160"),
        ("adult", "gradual", "unclear", "UB160"),
        ("adult", "sudden", "recent", "UB998"),
        ("adult", "assessed", "recent", "UB170"),
        ("adult", "injury", "recent", "UB998"),
    ],
)
def test_scope_and_injury(
    api_post: Post, age: str, onset: str, duration: str, target: str
) -> None:
    profile = {"ageGroup": age, "onsetType": onset, "duration": duration}
    result = api_post(API, {"nodeId": "UB110", "profile": profile}).json()
    assert result["nextNode"]["id"] == target
    assert result["complete"]


@pytest.mark.parametrize(
    ("value", "target"),
    [
        ("nerve", "UB210"),
        ("neck", "UB220"),
        ("shoulder", "UB230"),
        ("spine", "UB240"),
        ("unsure", "UB250"),
    ],
)
def test_referred_symptoms_stop(api_post: Post, value: str, target: str) -> None:
    result = api_post(API, {"nodeId": "UB200", "value": value}).json()
    assert result["nextNode"]["id"] == target
    assert result["complete"] and result["diagnosis"] is None


@pytest.mark.parametrize(
    ("reach", "duration", "target"),
    [
        ("unable", "recent", "UB398"),
        ("limited", "recent", "UB480"),
        ("unsure", "recent", "UB450"),
        ("comfortable", "persistent", "UB480"),
    ],
)
def test_reach_limits(api_post: Post, reach: str, duration: str, target: str) -> None:
    context = {"ageGroup": "adult", "duration": duration, "onsetType": "gradual"}
    result = api_post(
        API,
        {
            "nodeId": "UB300",
            "patientContext": context,
            "profile": {"upperBackRange": reach, "upperBackPattern": "sore"},
        },
    ).json()
    if reach != "unable":
        assert result["nextNode"]["id"] == "UB400"
        result = api_post(
            API,
            {
                "nodeId": "UB400",
                "value": "usual",
                "patientContext": result["patientContext"],
            },
        ).json()
    assert result["nextNode"]["id"] == target and result["complete"]


def test_incomplete_or_invalid_input(api_post: Post) -> None:
    for payload in [
        {"nodeId": "UB100", "selectedRedFlags": ["N101"]},
        {"nodeId": "UB110", "profile": {"ageGroup": "adult"}},
        {"nodeId": "UB200", "value": "unknown"},
        {"nodeId": "UB300", "profile": {"upperBackRange": "limited"}},
        {"nodeId": "UB400", "value": "invalid"},
    ]:
        assert api_post(API, payload).status_code == 422
    assert api_post(API, {"nodeId": "UB100"}).json()["nextNode"] is None
    assert (
        api_post(API, {"nodeId": "UB400", "value": "usual"}).json()["nextNode"]["id"]
        == "UB450"
    )


def test_contradictory_safety_answers_cannot_clear_screen(api_post: Post) -> None:
    for payload in [
        {"value": "UB101", "selectedRedFlags": []},
        {"value": ""},
        {"selectedRedFlags": ["UB101"], "answer": "none"},
    ]:
        assert api_post(API, {"nodeId": "UB100", **payload}).status_code == 422


def test_all_upper_back_nodes_are_reachable_and_terminate() -> None:
    tree = DecisionTree()
    nodes = {
        key: node
        for i in range(1, 5)
        for key, node in tree.get_layer(f"upper_back_{i}").nodes.items()
    }
    visited: set[str] = set()

    def walk(key: str, path: set[str]) -> None:
        assert key not in path, f"cycle at {key}"
        if key in visited:
            return
        node = nodes[key]
        visited.add(key)
        if node.type == "info":
            assert node.patient_title and node.patient_text
            return
        if node.type == "screening":
            targets = [
                node.default_next_node_id,
                *(flag.next_node_id for flag in node.red_flags),
            ]
        elif node.type == "patient_profile":
            targets = [node.next_node_id]
        elif node.type == "router":
            assert node.rules[-1].condition == "default"
            targets = [rule.next_node_id for rule in node.rules]
        elif node.type == "question":
            targets = [option.next_node_id for option in node.options]
        else:
            assert (
                node.type == "diagnosis" and node.handoff and node.confidence_score == 0
            )
            assert (
                node.handoff.next_node_id
                == tree.get_root_node(node.handoff.next_layer).id
            )
            targets = [node.handoff.next_node_id]
        assert targets
        for target in targets:
            walk(target, path | {key})

    walk("UB100", set())
    assert visited == nodes.keys()
