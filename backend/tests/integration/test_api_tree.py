from collections.abc import Callable

import httpx
import pytest

from api.main import DecisionTreeResponse


def test_intake_context_is_returned_and_isolated(api_post: Callable[[str, dict[str, object]], httpx.Response]) -> None:
    response = api_post("/api/decision-tree", {})
    assert response.status_code == 200
    assert response.json()["node"]["id"] == "0100"
    response = api_post("/api/decision-tree", {"nodeId": "0100", "value": "shoulder"})
    assert response.status_code == 200
    assert response.json()["nextNode"]["id"] == "0110"
    assert response.json()["patientContext"] == {"primaryRegion": "shoulder"}
    assert api_post("/api/decision-tree", {}).json()["patientContext"] == {}
    response = api_post("/api/decision-tree", {"nodeId": "100", "selectedRedFlags": ["rf_vascular_cardiac"]})
    assert response.json()["diagnosis"]["id"] == "999"
    assert response.json()["complete"] is True


def test_shoulder_safety_tiers_and_neck_routing(api_post: Callable[[str, dict[str, object]], httpx.Response]) -> None:
    for flags, expected in [
        (['rf_systemic_postop'], '310'),
        (['rf_systemic_postop', 'rf_infection'], '999'),
        (['rf_infection', 'rf_systemic_postop'], '999'),
    ]:
        response = api_post('/api/decision-tree', {'nodeId': '100', 'selectedRedFlags': flags})
        assert response.status_code == 200
        assert response.json()['diagnosis']['id'] == expected
        assert response.json()['complete'] is True
    for subregion, expected in [('outer_arm', '3000'), ('neck_to_arm', '200')]:
        response = api_post('/api/decision-tree', {
            'nodeId': '100', 'selectedRedFlags': [], 'patientContext': {'painSubRegion': subregion, 'mainFeeling': 'stiff', 'ageGroup':'40_to_65', 'healthHistory':['none']},
        })
        assert response.status_code == 200
        assert response.json()['nextNode']['id'] == expected
        assert response.json()['complete'] is False
    assert api_post('/api/decision-tree', {'nodeId': '100', 'selectedRedFlags': ['unknown']}).status_code == 422


def test_shoulder_track_routing_skips_questionnaire_and_profile_cards(api_post: Callable[[str, dict[str, object]], httpx.Response]) -> None:
    for region, feeling, expected in [
        ('top_shoulder', 'stiff', '3500'),
        ('front_shoulder', 'loose_or_slipping', '3700'),
        ('outer_arm', 'stiff', '3000'),
    ]:
        response = api_post('/api/decision-tree', {
            'nodeId': '400', 'patientContext': {
                'painSubRegion': region, 'mainFeeling': feeling, 'ageGroup': '40_to_65',
                'onsetType': 'gradual', 'healthHistory': ['none'],
            },
        })
        assert response.status_code == 200
        assert response.json()['nextNode']['id'] == expected
        assert response.json()['complete'] is False


@pytest.mark.parametrize(("location", "age", "flags", "answers", "expected"), [
    ("outer_elbow", "adult", [], ["2", "2", "1", "1", "1", None, "1"], "E4810"),
    ("inner_elbow", "adult", [], ["2", "2", "1", "2", "1", "1", None, "1"], "E4820"),
    ("outer_elbow", "adult", [], ["2", "2", "1", "1", "1", None, "2"], "E4920"),
    ("inner_elbow", "adult", [], ["2", "2", "1", "2", "1", "1", None, "2"], "E4920"),
    ("outer_elbow", "adult", [], ["2", "2", "1", "2", "2", "2", None], "E4830"),
    ("back_elbow", "adult", [], ["2", "2", "1", "1"], "E502"),
    ("back_elbow", "adult", [], ["2", "2", "1", "2"], "E503"),
    ("front_elbow", "adult", [], ["2", "2", "1"], "E501"),
    ("elbow_to_fingers", "adult", [], ["2", "1", "1", "1", "2"], "E312"),
    ("elbow_to_fingers", "adult", [], ["2", "1", "1", "1", "1"], "E315"),
    ("outer_elbow", "under_18", [], [], "E998"),
    ("front_elbow", "adult", ["E112"], [], "E998"),
    ("back_elbow", "under_18", ["E112", "E115"], [], "E999"),
])
def test_elbow_assessment_over_http(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    location: str,
    age: str,
    flags: list[str],
    answers: list[str | None],
    expected: str,
) -> None:
    context: dict[str, object] = {}
    node_id = "0100"

    def advance(payload: dict[str, object]) -> DecisionTreeResponse:
        nonlocal context, node_id
        response = api_post("/api/decision-tree", {
            "nodeId": node_id, "patientContext": context, **payload,
        })
        assert response.status_code == 200, response.text
        step = DecisionTreeResponse.model_validate_json(response.content)
        assert step.next_node is not None
        assert step.next_node.type != "questionnaire_eval"
        assert "highFABQ" not in step.patient_context
        node_id = step.next_node.id
        context = dict(step.patient_context)
        return step

    advance({"value": "elbow"})
    advance({"value": location})
    advance({"profile": {
        "ageGroup": age, "onsetType": "gradual", "duration": "under_6w", "healthHistory": ["none"],
    }})
    assert node_id == "E100"
    last_step = advance({"selectedRedFlags": flags})
    visited = []
    for answer in answers:
        visited.append(node_id)
        last_step = advance({"value": answer} if answer is not None else {})
    if location in {"front_elbow", "back_elbow"} and not flags:
        assert visited[:2] == ["E200", "E210"]
    assert last_step.complete
    assert last_step.diagnosis is not None and last_step.diagnosis.id == expected


@pytest.mark.parametrize(("location", "answers", "target"), [
    ("wrist_neck_referral", ["1"], "W300"),
    ("palm_wrist_fingers", ["2", "1", "1"], "W310"),
    ("palm_wrist_fingers", ["2", "1", "2"], "W3814"),
    ("palm_wrist_fingers", ["2", "1", "3"], "W315"),
    ("thumb_side_wrist", ["2", "2", "1"], "W320"),
    ("thumb_side_wrist", ["2", "2", "2", "5", "1"], "W330"),
    ("thumb_side_wrist", ["2", "2", "2", "5", "2"], "W3500"),
    ("pinky_side_wrist", ["2", "2", "2", "5"], "W3805"),
    ("back_center_wrist", ["2", "2", "2", "5"], "W3802"),
    ("back_center_wrist", ["2", "2", "2", "1"], "W3800"),
    ("back_center_wrist", ["2", "2", "2", "2"], "W3801"),
    ("pinky_side_wrist", ["2", "2", "2", "4"], "W3803"),
    ("pinky_side_wrist", ["2", "2", "2", "6"], "W998"),
    ("palm_wrist_fingers", ["2", "2", "2", "5"], "W998"),
])
def test_wrist_phase1_routes(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    location: str,
    answers: list[str],
    target: str,
) -> None:
    step = api_post("/api/decision-tree", {"nodeId": "0100", "value": "wrist"}).json()
    assert step["nextNode"]["id"] == "0130"
    step = api_post("/api/decision-tree", {
        "nodeId": "0130", "value": location, "patientContext": step["patientContext"],
    }).json()
    assert step["nextNode"]["id"] == "0200_wrist"
    step = api_post("/api/decision-tree", {
        "nodeId": "0200_wrist", "patientContext": step["patientContext"],
        "profile": {
            "ageGroup": "adult", "onsetType": "gradual", "duration": "under_6w",
            "healthHistory": ["metabolic_or_thyroid"],
        },
    }).json()
    assert step["nextNode"]["id"] == "W100"
    context = step["patientContext"]
    assert context["healthHistory"] == ["metabolic_or_thyroid"]
    step = api_post("/api/decision-tree", {
        "nodeId": "W100", "selectedRedFlags": [], "patientContext": context,
    }).json()
    assert step["nextNode"]["id"] == "W200"
    for answer in answers:
        response = api_post("/api/decision-tree", {
            "nodeId": step["nextNode"]["id"], "value": answer, "patientContext": step["patientContext"],
        })
        assert response.status_code == 200, response.text
        step = response.json()
    assert step["nextNode"]["id"] == target


@pytest.mark.parametrize(("entry", "answers", "target"), [
    ("W3500", ["1", "1"], "W4410"),
    ("W3500", ["2", "1", "1"], "W4410"),
    ("W3500", ["2", "2"], "W4830"),
    ("W3500", ["1", "2"], "W4930"),
    ("W3814", ["1"], "W4854"),
    ("W3814", ["2"], "W4857"),
    ("W3800", ["1"], "W4850"),
    ("W3800", ["2"], "W3890"),
    ("W3801", ["1"], "W4851"),
    ("W3801", ["2"], "W3890"),
    ("W3802", ["1"], "W4852"),
    ("W3802", ["2"], "W3890"),
    ("W3803", ["1"], "W4853"),
    ("W3803", ["2"], "W3890"),
    ("W3805", ["1"], "W4855"),
    ("W3805", ["2"], "W3890"),
    ("W3805", ["3"], "W4852"),
])
def test_wrist_phase2_routes(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    entry: str,
    answers: list[str],
    target: str,
) -> None:
    node_id = entry
    context = {"duration": "under_6w", "healthHistory": ["none"]}
    for answer in answers:
        response = api_post("/api/decision-tree", {
            "nodeId": node_id, "value": answer, "patientContext": context,
        })
        assert response.status_code == 200, response.text
        step = DecisionTreeResponse.model_validate_json(response.content)
        assert step.next_node is not None
        assert step.next_node.type != "questionnaire_eval"
        node_id = step.next_node.id
    assert node_id == target


@pytest.mark.parametrize(("location", "answers", "expected"), [
    ("palm_wrist_fingers", ["2", "1", "2", "1"], "W4854"),
    ("palm_wrist_fingers", ["2", "1", "2", "2"], "W4857"),
    ("thumb_side_wrist", ["2", "2", "2", "5", "2", "1", "1", "1"], "W4820"),
    ("thumb_side_wrist", ["2", "2", "2", "5", "2", "1", "1", "2"], "W4920"),
    ("thumb_side_wrist", ["2", "2", "2", "5", "2", "1", "2"], "W4930"),
    ("thumb_side_wrist", ["2", "2", "2", "5", "2", "2", "2"], "W4830"),
    ("pinky_side_wrist", ["2", "2", "2", "5", "1"], "W4855"),
    ("back_center_wrist", ["2", "2", "2", "5", "1"], "W4852"),
    ("back_center_wrist", ["2", "2", "2", "1", "1"], "W4850"),
    ("back_center_wrist", ["2", "2", "2", "2", "1"], "W4851"),
    ("back_center_wrist", ["2", "2", "2", "4", "1"], "W4853"),
])
def test_wrist_assessment_to_terminal_result(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    location: str,
    answers: list[str],
    expected: str,
) -> None:
    node_id = "0100"
    context: dict[str, object] = {}

    def advance(payload: dict[str, object]) -> DecisionTreeResponse:
        nonlocal node_id, context
        response = api_post("/api/decision-tree", {
            "nodeId": node_id, "patientContext": context, **payload,
        })
        assert response.status_code == 200, response.text
        step = DecisionTreeResponse.model_validate_json(response.content)
        assert step.next_node is not None and step.next_node.type != "questionnaire_eval"
        node_id = step.next_node.id
        context = dict(step.patient_context)
        return step

    advance({"value": "wrist"})
    advance({"value": location})
    advance({"profile": {
        "ageGroup": "adult", "onsetType": "gradual", "duration": "under_6w", "healthHistory": ["none"],
    }})
    last = advance({"selectedRedFlags": []})
    for answer in answers:
        last = advance({"value": answer})
    assert last.complete and last.diagnosis is not None
    assert last.diagnosis.id == expected
    assert last.diagnosis.next_steps and 3 <= len(last.diagnosis.next_steps) <= 4


@pytest.mark.parametrize(("flags", "age", "expected"), [
    (["W101"], "adult", "W999"),
    (["W104"], "adult", "W999"),
    (["W111"], "adult", "W998"),
    (["W114"], "adult", "W998"),
    (["W111", "W104"], "under_18", "W999"),
    ([], "under_18", "W998"),
])
def test_wrist_safety_over_http(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    flags: list[str],
    age: str,
    expected: str,
) -> None:
    response = api_post("/api/decision-tree", {
        "nodeId": "W100", "selectedRedFlags": flags, "patientContext": {"ageGroup": age},
    })
    assert response.status_code == 200
    step = DecisionTreeResponse.model_validate_json(response.content)
    assert step.complete and step.diagnosis is not None and step.diagnosis.id == expected
