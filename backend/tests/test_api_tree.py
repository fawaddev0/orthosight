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
    response = client.post("/api/decision-tree", json={"nodeId": "130", "selectedRedFlags": ["131"]})
    assert response.json()["diagnosis"]["id"] == "999"
    assert response.json()["complete"] is True
