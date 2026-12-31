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
        ] == ["0150"]
        neck = next(h for h in root["hotspots"] if h["value"] == "neck")
        assert "Upper Back" not in neck["label"]
        result = api_post(path, choice).json()
        assert result["nextNode"]["id"] == "0150"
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
        ([], "UB200"),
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
    response = api_post(
        API,
        {
            "nodeId": "UB100",
            "selectedRedFlags": flags,
            "patientContext": {
                "ageGroup": "18_to_44",
                "onsetType": "gradual",
                "healthHistory": ["none"],
            },
        },
    ).json()
    assert response["nextNode"]["id"] == target
    assert response["complete"] == bool(flags)
    assert response["diagnosis"] is None


LAYER2 = {
    "symptomRegion": "periscapular_local",
    "spreadPattern": "regional",
    "inflammatoryStiffness": "no",
    "fearAvoidance": "low",
}
LAYER3: dict[str, str | list[str]] = {
    "activeArmReach": "limited_mild_mod",
    "assistedArmReach": "easier_with_help",
    "scapularNoiseAndBorder": "none",
    "triggerPointFeatures": ["none"],
    "posturalFeatures": ["none"],
}
LAYER4: dict[str, str | list[str]] = {
    "wingingAndStrength": "none",
    "wingingClues": ["none"],
    "scapularAssistResponse": "no_change",
}
RESULTS = {
    "UB410": ("snapping_scapula_syndrome", 70, False),
    "UB415": ("snapping_scapula_structural_referral", 65, True),
    "UB420": ("scapular_dyskinesis", 65, False),
    "UB430": ("myofascial_pain_syndrome_upper_back", 75, False),
    "UB440": ("upper_crossed_syndrome", 72, False),
    "UB460": ("scapular_winging_referral", 70, True),
    "UB470": ("upper_back_weakness_referral", 55, True),
}


def walk_upper_back(
    api_post: Post,
    motion: dict[str, str | list[str]],
    strength: dict[str, str | list[str]],
    history: list[str],
    target: str,
    fear_avoidance: str,
) -> httpx.Response:
    context: dict[str, str | list[str] | bool] = {}
    itinerary: list[tuple[str, dict[str, object], str]] = [
        ("0100", {"value": "upper_back"}, "0150"),
        ("0150", {"value": "medial_scapular"}, "0200_upper_back"),
        (
            "0200_upper_back",
            {
                "profile": {
                    "ageGroup": "18_to_44",
                    "onsetType": "gradual",
                    "duration": "over_12w",
                    "healthHistory": history,
                }
            },
            "UB100",
        ),
        ("UB100", {"selectedRedFlags": []}, "UB200"),
        ("UB200", {"profile": {**LAYER2, "fearAvoidance": fear_avoidance}}, "UB300"),
        ("UB300", {"profile": {**LAYER3, **motion}}, "UB400"),
        ("UB400", {"profile": {**LAYER4, **strength}}, target),
    ]
    for node, answer, expected in itinerary:
        response = api_post(
            OPT_IN, {"nodeId": node, "patientContext": context, **answer}
        )
        assert response.status_code == 200
        result = response.json()
        assert result["nextNode"]["id"] == expected
        assert result["complete"] == (expected == target)
        context = result["patientContext"]
    return response


@pytest.mark.parametrize(
    ("motion", "strength", "history", "target"),
    [
        ({"scapularNoiseAndBorder": "painful_snap_or_grind"}, {}, ["none"], "UB410"),
        ({"scapularNoiseAndBorder": "deep_border_pain_no_snap"}, {}, ["none"], "UB410"),
        (
            {"scapularNoiseAndBorder": "painful_snap_or_grind"},
            {},
            ["prior_rib_scapula_fracture"],
            "UB415",
        ),
        (
            {"scapularNoiseAndBorder": "deep_border_pain_no_snap"},
            {},
            ["prior_rib_scapula_fracture"],
            "UB415",
        ),
        ({}, {"scapularAssistResponse": "relieves_pain"}, ["none"], "UB420"),
        (
            {"triggerPointFeatures": ["tight_knot", "pressure_reproduces_pain"]},
            {},
            ["none"],
            "UB430",
        ),
        (
            {"posturalFeatures": ["slouched_forward_head", "sustained_position_ache"]},
            {},
            ["none"],
            "UB440",
        ),
        (
            {"scapularNoiseAndBorder": "painful_snap_or_grind"},
            {"wingingAndStrength": "visible_winging_or_droop"},
            ["none"],
            "UB460",
        ),
        (
            {},
            {"wingingAndStrength": "arm_fatigue_or_weak"},
            ["prior_neck_chest_surgery"],
            "UB460",
        ),
        (
            {},
            {"wingingAndStrength": "arm_fatigue_or_weak"},
            ["recent_viral_illness"],
            "UB460",
        ),
        (
            {},
            {
                "wingingAndStrength": "arm_fatigue_or_weak",
                "wingingClues": ["hard_chair_discomfort"],
            },
            ["none"],
            "UB460",
        ),
        (
            {},
            {
                "wingingAndStrength": "arm_fatigue_or_weak",
                "wingingClues": ["side_abduction_droop"],
            },
            ["none"],
            "UB460",
        ),
        (
            {},
            {
                "wingingAndStrength": "arm_fatigue_or_weak",
                "wingingClues": ["overhead_flexion_blocked"],
            },
            ["none"],
            "UB460",
        ),
        ({}, {"wingingAndStrength": "arm_fatigue_or_weak"}, ["none"], "UB470"),
        (
            {"scapularNoiseAndBorder": "painless_noise"},
            {},
            ["prior_rib_scapula_fracture"],
            "UB450",
        ),
        ({}, {}, ["none"], "UB450"),
        ({"triggerPointFeatures": ["neck_stretch_pulls"]}, {}, ["none"], "UB450"),
        (
            {"scapularNoiseAndBorder": "painful_snap_or_grind"},
            {"wingingAndStrength": "new_weakness"},
            ["none"],
            "UB4999",
        ),
    ],
)
def test_upper_back_traversal(
    api_post: Post,
    motion: dict[str, str | list[str]],
    strength: dict[str, str | list[str]],
    history: list[str],
    target: str,
) -> None:
    result = walk_upper_back(api_post, motion, strength, history, target, "high").json()
    context = result["patientContext"]
    assert context["fearAvoidance"] == "high"
    assert context["activeArmReach"] == "limited_mild_mod"
    if target in RESULTS:
        key, confidence, referral = RESULTS[target]
        diagnosis = result["diagnosis"]
        assert diagnosis == result["nextNode"]
        assert diagnosis["confidenceScore"] == confidence
        assert diagnosis["contextUpdates"]["conditionKey"] == key
        assert diagnosis["contextUpdates"]["fearAvoidance"] == "high"
        assert diagnosis["contextUpdates"].get("referralRequired", False) is referral
        assert context["conditionKey"] == key
        plan = api_post(
            "/api/exercise-plan",
            {"diagnosis": diagnosis, "patient_history": "", "questionnaire": []},
        )
        assert plan.status_code == 200
        assert plan.json()["exercises"] == []
        assert any("worry" in message for message in plan.json()["precautions"])
    else:
        assert result["diagnosis"] is None
        assert result["nextNode"]["type"] == "info"


@pytest.mark.parametrize("fear_avoidance", ["high", "low"])
def test_saved_fear_avoidance_reaches_upper_back_plan(
    api_post: Post, fear_avoidance: str
) -> None:
    result = walk_upper_back(
        api_post,
        {"triggerPointFeatures": ["tight_knot", "pressure_reproduces_pain"]},
        {},
        ["none"],
        "UB430",
        fear_avoidance,
    ).json()
    assert result["patientContext"]["fearAvoidance"] == fear_avoidance
    # The web client submits nextNode directly, without adding context updates.
    response = api_post(
        "/api/exercise-plan",
        {"diagnosis": result["nextNode"], "patient_history": "", "questionnaire": []},
    )
    assert response.status_code == 200
    reassurance = (
        "It is understandable to worry about movement when you hurt. "
        "Tell your clinician what worries you so you can plan a gradual return to comfortable movement."
    )
    assert (reassurance in response.json()["precautions"]) == (fear_avoidance == "high")


@pytest.mark.parametrize(
    ("age", "onset", "history", "flags", "target"),
    [
        ("under_18", "gradual", ["none"], [], "UB160"),
        ("under_18", "unassessed_injury", ["none"], [], "UB998"),
        ("18_to_44", "unassessed_injury", ["none"], [], "UB998"),
        ("60_plus", "sudden_no_injury", ["none"], [], "UB998"),
        (
            "45_to_59",
            "sudden_no_injury",
            ["desk_or_screen_work", "fragile_bones_or_steroids"],
            [],
            "UB998",
        ),
        ("18_to_44", "sudden_no_injury", ["none"], [], "UB200"),
        ("60_plus", "gradual", ["fragile_bones_or_steroids"], [], "UB200"),
        ("60_plus", "assessed_injury", ["none"], [], "UB200"),
        ("60_plus", "sudden_no_injury", ["none"], ["UB101"], "UB999"),
    ],
)
def test_scope_and_injury(
    api_post: Post,
    age: str,
    onset: str,
    history: list[str],
    flags: list[str],
    target: str,
) -> None:
    context = {
        "ageGroup": age,
        "onsetType": onset,
        "duration": "under_6w",
        "healthHistory": history,
    }
    result = api_post(
        API, {"nodeId": "UB100", "selectedRedFlags": flags, "patientContext": context}
    ).json()
    assert result["nextNode"]["id"] == target
    assert result["complete"] == (target != "UB200")


@pytest.mark.parametrize(
    ("profile", "age", "target"),
    [
        (
            {
                "symptomRegion": "spine_rib_breathing",
                "spreadPattern": "widespread_bilateral",
            },
            "18_to_44",
            "UB240",
        ),
        (
            {"spreadPattern": "widespread_bilateral", "inflammatoryStiffness": "yes"},
            "18_to_44",
            "UB245",
        ),
        (
            {"inflammatoryStiffness": "yes", "symptomRegion": "arm_nerve_symptoms"},
            "18_to_44",
            "UB246",
        ),
        ({"inflammatoryStiffness": "yes"}, "45_to_59", "UB300"),
        ({"symptomRegion": "arm_nerve_symptoms"}, "18_to_44", "UB210"),
        ({"symptomRegion": "neck_joint_dominant"}, "18_to_44", "UB220"),
        ({"symptomRegion": "shoulder_joint_dominant"}, "18_to_44", "UB230"),
        ({"symptomRegion": "upper_trap_neck_overlap"}, "18_to_44", "UB300"),
        ({"symptomRegion": "overhead_shoulder_blade"}, "18_to_44", "UB300"),
    ],
)
def test_differential_screen(
    api_post: Post, profile: dict[str, str], age: str, target: str
) -> None:
    result = api_post(
        API,
        {
            "nodeId": "UB200",
            "profile": {**LAYER2, **profile},
            "patientContext": {"ageGroup": age},
        },
    ).json()
    assert result["nextNode"]["id"] == target
    assert result["complete"] == (target != "UB300")
    assert result["diagnosis"] is None


@pytest.mark.parametrize(
    ("reach", "assisted", "target"),
    [
        ("unable", "stiff_even_with_help", "UB398"),
        ("limited_mild_mod", "stiff_even_with_help", "UB395"),
        ("limited_overhead_drop", "easier_with_help", "UB400"),
        ("full", "not_limited", "UB400"),
    ],
)
def test_reach_limits(api_post: Post, reach: str, assisted: str, target: str) -> None:
    result = api_post(
        API,
        {
            "nodeId": "UB300",
            "profile": {
                **LAYER3,
                "activeArmReach": reach,
                "assistedArmReach": assisted,
            },
        },
    ).json()
    assert result["nextNode"]["id"] == target
    assert result["complete"] == (target != "UB400")


def test_unsure_assisted_reach_continues_via_handoff(api_post: Post) -> None:
    profile = {**LAYER3, "assistedArmReach": "unsure"}
    response = api_post(API, {"nodeId": "UB300", "profile": profile})
    assert response.status_code == 200
    result = response.json()
    assert result["patientContext"]["assistedArmReach"] == "unsure"
    assert result["nextNode"]["id"] == "UB400"
    handoff = DecisionTree().get_next_node(
        "UB350", patient_context=result["patientContext"]
    )
    assert handoff is not None and handoff.id == "UB390"


@pytest.mark.parametrize(
    ("context", "target"),
    [
        (
            {"triggerPointFeatures": ["pressure_reproduces_pain", "spreading_ache"]},
            "UB430",
        ),
        ({"triggerPointFeatures": ["tight_knot", "spreading_ache"]}, "UB430"),
        (
            {
                "painSubRegion": "scapular_overhead_or_winging",
                "healthHistory": ["overhead_sports_or_work"],
            },
            "UB420",
        ),
        (
            {
                "symptomRegion": "overhead_shoulder_blade",
                "healthHistory": ["overhead_sports_or_work"],
            },
            "UB420",
        ),
        ({"posturalFeatures": ["slouched_forward_head", "wall_check_gap"]}, "UB440"),
        (
            {
                "posturalFeatures": ["sustained_position_ache"],
                "healthHistory": ["desk_or_screen_work"],
            },
            "UB440",
        ),
        (
            {"posturalFeatures": ["wall_check_gap", "morning_late_day_headache"]},
            "UB440",
        ),
    ],
)
def test_remaining_pattern_rules(
    api_post: Post, context: dict[str, str | list[str]], target: str
) -> None:
    baseline = {
        **LAYER3,
        "painSubRegion": "medial_scapular",
        "symptomRegion": "periscapular_local",
        "healthHistory": ["none"],
        "fearAvoidance": "low",
    }
    result = api_post(
        API,
        {
            "nodeId": "UB400",
            "profile": LAYER4,
            "patientContext": {**baseline, **context},
        },
    ).json()
    assert result["diagnosis"]["id"] == target


@pytest.mark.parametrize("node_id", RESULTS)
def test_upper_back_precautions_use_registered_result(
    api_post: Post,
    monkeypatch: pytest.MonkeyPatch,
    node_id: str,
) -> None:
    def unexpected_retrieval(*_args: object, **_kwargs: object) -> str:
        pytest.fail("Upper-back plans must bypass GraphRAG retrieval")

    monkeypatch.setattr("graphrag.plan.ask", unexpected_retrieval)
    diagnosis = api_post(API, {"nodeId": node_id}).json()["diagnosis"]
    diagnosis["contextUpdates"] = {
        "conditionKey": "wrong_key",
        "referralRequired": False,
    }
    request = {"diagnosis": diagnosis, "patient_history": "", "questionnaire": []}
    response = api_post("/api/exercise-plan", request)
    assert response.status_code == 200
    plan = response.json()
    assert plan["exercises"] == []
    assert any("physiotherapist" in message for message in plan["instructions"])
    assert any("emergency" in message for message in plan["precautions"])
    assert all("worry" not in message for message in plan["precautions"])
    assert (
        any("before starting exercises" in item for item in plan["precautions"])
        == RESULTS[node_id][2]
    )
    diagnosis["id"] = "UB9999"
    assert api_post("/api/exercise-plan", request).status_code == 422


def test_incomplete_or_invalid_input(api_post: Post) -> None:
    for payload in [
        {"nodeId": "UB100", "selectedRedFlags": ["N101"]},
        {"nodeId": "0200_upper_back", "profile": {"ageGroup": "18_to_44"}},
        {"nodeId": "UB200", "profile": {"symptomRegion": "unknown"}},
        {"nodeId": "UB300", "profile": {"activeArmReach": "limited_mild_mod"}},
        {
            "nodeId": "UB400",
            "profile": {**LAYER4, "wingingClues": ["none", "hard_chair_discomfort"]},
        },
        {
            "nodeId": "UB300",
            "profile": {**LAYER3, "posturalFeatures": ["none", "wall_check_gap"]},
        },
    ]:
        assert api_post(API, payload).status_code == 422
    assert api_post(API, {"nodeId": "UB100"}).json()["nextNode"] is None


def test_contradictory_safety_answers_cannot_clear_screen(api_post: Post) -> None:
    for payload in [
        {"value": "UB101", "selectedRedFlags": []},
        {"value": ""},
        {"selectedRedFlags": ["UB101"], "answer": "none"},
    ]:
        assert api_post(API, {"nodeId": "UB100", **payload}).status_code == 422


@pytest.mark.parametrize(
    ("node_id", "profile", "key", "clinical"),
    [
        (
            "0200_upper_back",
            {"ageGroup": "60_plus", "onsetType": "gradual", "duration": "over_12w"},
            "healthHistory",
            ["fragile_bones_or_steroids", "desk_or_screen_work"],
        ),
        ("UB300", LAYER3, "triggerPointFeatures", ["tight_knot", "spreading_ache"]),
        (
            "UB300",
            LAYER3,
            "posturalFeatures",
            ["slouched_forward_head", "wall_check_gap"],
        ),
        (
            "UB400",
            LAYER4,
            "wingingClues",
            ["hard_chair_discomfort", "side_abduction_droop"],
        ),
    ],
)
def test_none_is_exclusive_in_profiles(
    api_post: Post,
    node_id: str,
    profile: dict[str, str | list[str]],
    key: str,
    clinical: list[str],
) -> None:
    context = {
        **LAYER2,
        **LAYER3,
        "primaryRegion": "upper_back",
        "painSubRegion": "medial_scapular",
        "healthHistory": ["none"],
    }
    for values in (["none", *clinical], [*clinical, "none"]):
        rejected = api_post(
            API,
            {
                "nodeId": node_id,
                "profile": {**profile, key: values},
                "patientContext": context,
            },
        )
        assert rejected.status_code == 422
        assert key in rejected.json()["detail"]
    for values in (["none"], clinical):
        accepted = api_post(
            API,
            {
                "nodeId": node_id,
                "profile": {**profile, key: values},
                "patientContext": context,
            },
        )
        assert accepted.status_code == 200
        assert accepted.json()["patientContext"][key] == values


@pytest.mark.parametrize(
    ("key", "clinical"),
    [
        ("healthHistory", "prior_neck_chest_surgery"),
        ("triggerPointFeatures", "tight_knot"),
        ("posturalFeatures", "wall_check_gap"),
        ("wingingClues", "hard_chair_discomfort"),
    ],
)
def test_layer4_rejects_contradictions_in_carried_context(
    api_post: Post, key: str, clinical: str
) -> None:
    context = {
        **LAYER2,
        **LAYER3,
        **LAYER4,
        "healthHistory": ["none"],
        "painSubRegion": "medial_scapular",
        key: ["none", clinical],
    }
    rejected = api_post(API, {"nodeId": "UB405", "patientContext": context})
    assert rejected.status_code == 422
    assert key in rejected.json()["detail"]


def test_layer4_emergency_takes_priority_over_conflicting_movement_history(
    api_post: Post,
) -> None:
    response = api_post(
        API,
        {
            "nodeId": "UB405",
            "patientContext": {
                "wingingAndStrength": "new_weakness",
                "triggerPointFeatures": ["none", "tight_knot"],
            },
        },
    )
    assert response.status_code == 200
    assert response.json()["nextNode"]["id"] == "UB4999"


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
            assert node.type == "diagnosis"
            if not node.handoff:
                assert node.id in RESULTS and node.context_updates and node.next_steps
                return
            assert node.confidence_score == 0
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
