from fastapi.testclient import TestClient

from api.main import app


def test_intake_context_is_returned_and_isolated() -> None:
    client = TestClient(app)
    response = client.post("/api/decision-tree", json={})
    assert response.status_code == 200
    assert response.json()["node"]["id"] == "0100"
    response = client.post("/api/decision-tree", json={"nodeId": "0100", "value": "shoulder"})
    assert response.status_code == 200
    assert response.json()["nextNode"]["id"] == "0110"
    assert response.json()["patientContext"] == {"primaryRegion": "shoulder"}
    assert client.post("/api/decision-tree", json={}).json()["patientContext"] == {}
    response = client.post("/api/decision-tree", json={"nodeId": "100", "selectedRedFlags": ["rf_vascular_cardiac"]})
    assert response.json()["diagnosis"]["id"] == "999"
    assert response.json()["complete"] is True


def test_shoulder_safety_tiers_and_neck_routing() -> None:
    client = TestClient(app)
    for flags, expected in [
        (['rf_systemic_postop'], '310'),
        (['rf_systemic_postop', 'rf_infection'], '999'),
        (['rf_infection', 'rf_systemic_postop'], '999'),
    ]:
        response = client.post('/api/decision-tree', json={'nodeId': '100', 'selectedRedFlags': flags})
        assert response.status_code == 200
        assert response.json()['diagnosis']['id'] == expected
        assert response.json()['complete'] is True
    for subregion, expected in [('outer_arm', '3000'), ('neck_to_arm', '200')]:
        response = client.post('/api/decision-tree', json={
            'nodeId': '100', 'selectedRedFlags': [], 'patientContext': {'painSubRegion': subregion, 'mainFeeling': 'stiff', 'ageGroup':'40_to_65', 'healthHistory':['none']},
        })
        assert response.status_code == 200
        assert response.json()['nextNode']['id'] == expected
        assert response.json()['complete'] is False
    assert client.post('/api/decision-tree', json={'nodeId': '100', 'selectedRedFlags': ['unknown']}).status_code == 422


def test_shoulder_track_routing_skips_questionnaire_and_profile_cards() -> None:
    client = TestClient(app)
    for region, feeling, expected in [
        ('top_shoulder', 'stiff', '3500'),
        ('front_shoulder', 'loose_or_slipping', '3700'),
        ('outer_arm', 'stiff', '3000'),
    ]:
        response = client.post('/api/decision-tree', json={
            'nodeId': '400', 'patientContext': {
                'painSubRegion': region, 'mainFeeling': feeling, 'ageGroup': '40_to_65',
                'onsetType': 'gradual', 'healthHistory': ['none'],
            },
        })
        assert response.status_code == 200
        assert response.json()['nextNode']['id'] == expected
        assert response.json()['complete'] is False
