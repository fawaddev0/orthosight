"""Diagnoses returned over HTTP must be valid exercise-plan request payloads."""

from collections.abc import Callable

import httpx
import pytest
from pydantic import ValidationError

from api import main
from decision_tree.models import DiagnosisNode
from rag.phased_plan import PhasedPlan
from rag.response_generator import AnswerRequest


@pytest.mark.parametrize("node_id", ["4810_mod_low", "4840", "4870_anterior", "E4810", "E4820", "W4854"])
@pytest.mark.parametrize("clinical_differentials", [None, ["Alternative diagnosis"]])
def test_diagnosis_http_roundtrip_into_exercise_plan(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    monkeypatch: pytest.MonkeyPatch,
    node_id: str,
    clinical_differentials: list[str] | None,
) -> None:
    observed: list[DiagnosisNode] = []

    def generate(request: AnswerRequest) -> PhasedPlan:
        observed.append(request.diagnosis)
        return PhasedPlan(exercises=[], precautions=[], instructions=[])

    monkeypatch.setattr(main, "generate_phased_plan", generate)
    decision = api_post("/api/decision-tree", {"nodeId": node_id})
    assert decision.status_code == 200
    diagnosis = decision.json()["node"]
    assert isinstance(diagnosis["nextSteps"], list)
    diagnosis["clinicalDifferentials"] = clinical_differentials
    response = api_post("/api/exercise-plan", {
        "diagnosis": diagnosis,
        "patient_history": "Synthetic assessment history",
        "questionnaire": [{"question_id": "q1", "question": "Pain?", "answer": "3"}],
    })
    assert response.status_code == 200, response.text
    assert response.json() == {"exercises": [], "precautions": [], "instructions": []}
    assert len(observed) == 1
    assert observed[0].next_steps == tuple(diagnosis["nextSteps"])
    assert observed[0].clinical_differentials == (
        tuple(clinical_differentials) if clinical_differentials is not None else None
    )


@pytest.mark.parametrize("field", ["differentials", "nextSteps", "clinicalDifferentials"])
def test_diagnosis_arrays_still_reject_non_string_items(field: str) -> None:
    diagnosis = main.decision_tree.get_node("4810_mod_low").model_dump(mode="json", by_alias=True)
    diagnosis[field] = [123]
    with pytest.raises(ValidationError, match="valid string"):
        DiagnosisNode.model_validate(diagnosis)


def test_elbow_terminal_metadata_and_plan_eligibility(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import json
    from pathlib import Path

    from rag import agentic_retrieval, cloudflare_ai
    from rag.response_generator import _retrieval_condition

    expected = {
        "E300": "Cervical Radiculopathy",
        "E311": "Suspected Ulnar Neuropathy (Cubital Tunnel) or Radial Tunnel Syndrome - In-Person Evaluation Recommended",
        "E312": "Cubital Tunnel Syndrome",
        "E315": "Cubital Tunnel Syndrome",
        "E320": "Non-Tendinopathic Mechanical Elbow Presentation - In-Person Evaluation Recommended",
        "E330": "Suspected Ulnar Collateral Ligament (UCL) Injury - In-Person Evaluation Recommended",
        "E501": "Anterior or Posterior Elbow Pain - In-Person Physiotherapy Evaluation Recommended",
        "E502": "Olecranon Bursitis",
        "E503": "Distal Triceps Tendinopathy",
        "E998": "Non-Urgent Medical Evaluation Recommended",
        "E999": "Elbow Red Flag Positive - Urgent Medical Evaluation Required",
        "E3940": "Wrist Give-Way Weakness",
        "E3990": "Medial Elbow Pain with Ulnar Nerve Symptoms",
        "E4810": "Lateral Elbow Tendinopathy",
        "E4820": "Medial Elbow Tendinopathy",
        "E4830": "Unspecified Mild Elbow Pain",
        "E4920": "In-Person Clinical Evaluation Recommended - Elbow",
    }
    eligible = {"E4810": "Palm-down wrist lift", "E4820": "Palm-up wrist curl"}
    catalog_path = Path(__file__).resolve().parents[3] / "plans/rag/rehab-dataset/catalog.json"
    catalog = json.loads(catalog_path.read_text())
    assert {node_id for entry in catalog["conditions"] if entry["region"] == "elbow"
            for node_id in entry["diagnosis_ids"]} == set(eligible)

    leaves = {
        node.id for layer_id in ("elbow_1", "elbow_3", "elbow_4")
        for node in main.decision_tree.get_layer(layer_id).nodes.values()
        if isinstance(node, DiagnosisNode) and node.handoff is None
    }
    assert leaves == set(expected)

    def retrieve(condition: str, *args: object, **kwargs: object) -> list[agentic_retrieval.ContextChunk]:
        assert condition == expected[node_id] and node_id in eligible
        return [agentic_retrieval.ContextChunk(
            section_id="phase1", book="Test protocol", heading_path=["Initial phase"],
            page_start=1, page_end=1, text=f"Initial phase home exercise: {eligible[node_id]}.", matches=[],
        )]

    def generate(system: str, payload: str, schema: object, **kwargs: object) -> str:
        assert node_id in eligible
        assert eligible[node_id] in json.loads(payload)["chunks"][0]["text"]
        return json.dumps({"exercises": [eligible[node_id]], "precautions": [], "instructions": []})

    monkeypatch.setattr(agentic_retrieval, "retrieve_context", retrieve)
    monkeypatch.setattr(cloudflare_ai, "generate_json", generate)

    for node_id, label in expected.items():
        decision = api_post("/api/decision-tree", {"nodeId": node_id})
        assert decision.status_code == 200
        result = decision.json()
        assert result["complete"]
        diagnosis = DiagnosisNode.model_validate(result["diagnosis"])
        assert diagnosis.id == node_id and diagnosis.next_steps
        assert _retrieval_condition(diagnosis) == label
        plan_response = api_post("/api/exercise-plan", {
            "diagnosis": result["diagnosis"], "patient_history": "Synthetic assessment",
            "questionnaire": [{"question_id": "q1", "question": "Pain?", "answer": "3"}],
        })
        assert plan_response.status_code == 200
        assert plan_response.json()["exercises"] == ([eligible[node_id]] if node_id in eligible else [])


def test_wrist_terminal_metadata_and_plan_eligibility(
    api_post: Callable[[str, dict[str, object]], httpx.Response],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import json
    from pathlib import Path

    from rag import agentic_retrieval, cloudflare_ai
    from rag.response_generator import _retrieval_condition

    eligible = {
        "W4820": "De Quervain's Tenosynovitis",
        "W4850": "Rheumatoid Arthritis (Wrist/Hand)",
        "W4851": "Wrist or Hand Osteoarthritis",
        "W4852": "Wrist or Hand Tendinopathy",
        "W4853": "Simple Wrist or Hand Ligament Sprain",
        "W4854": "Carpal Tunnel Syndrome",
        "W4855": "Extensor Carpi Ulnaris Tendinopathy",
    }
    other = {
        "W300": "Suspected Cervical Radiculopathy (C6-C8) or Double Crush Syndrome - In-Person Evaluation Recommended",
        "W310": "Suspected Moderate-to-Severe Carpal Tunnel Syndrome or Progressive Hand Neuropathy - Prompt Evaluation Required",
        "W315": "Suspected Ulnar Neuropathy or Atypical Peripheral Neuropathy - In-Person Evaluation Recommended",
        "W320": "Suspected Trigger Thumb (Stenosing Flexor Tenosynovitis) or Triggering De Quervain's - In-Person Evaluation Recommended",
        "W330": "Suspected Thumb CMC Osteoarthritis, Intersection Syndrome, or Wartenberg's Syndrome - In-Person Evaluation Recommended",
        "W998": "Non-Urgent Medical / Specialist Referral Required (Pediatric, Inflammatory, Mass, Myelopathy/Polyneuropathy, Systemic, or Unassessed Screen)",
        "W999": "Acute Wrist or Hand Red Flag Positive - Urgent / Same-Day Medical Evaluation Required",
        "W3890": "Movement Intolerance or Suspected Mechanical Instability - Clinical Review Required",
        "W4830": "Unspecified Mild Wrist Pain",
        "W4857": "Clinical Evaluation Recommended - Unconfirmed Intermittent Hand Paresthesia",
        "W4920": "In-Person Clinical Evaluation Recommended - Persistent or High-Disability Wrist Pain",
        "W4930": "In-Person Clinical Evaluation Recommended - Radial Wrist Pain with Thumb Motor Give-Way or Superficial Radial Neuropathy",
    }
    expected = eligible | other
    catalog_path = Path(__file__).resolve().parents[3] / "plans/rag/rehab-dataset/catalog.json"
    catalog = json.loads(catalog_path.read_text())
    assert {node_id for entry in catalog["conditions"] if entry["region"] == "wrist"
            for node_id in entry["diagnosis_ids"]} == set(eligible)
    assert catalog["unmapped_diagnoses_do_not_select"]["wrist"] == {
        key: other[key] for key in ("W4830", "W4857", "W4920", "W4930")
    }
    leaves = {
        node.id for layer_id in ("wrist_1", "wrist_3", "wrist_4")
        for node in main.decision_tree.get_layer(layer_id).nodes.values()
        if isinstance(node, DiagnosisNode) and node.handoff is None
    }
    assert leaves == set(expected)

    retrieved: list[str] = []
    exercise = "Gentle finger curl"

    def retrieve(condition: str, *args: object, **kwargs: object) -> list[agentic_retrieval.ContextChunk]:
        retrieved.append(condition)
        return [agentic_retrieval.ContextChunk(
            section_id="phase1", book="Synthetic protocol", heading_path=["Initial phase"],
            page_start=1, page_end=1, text=f"Initial phase exercise: {exercise}.", matches=[],
        )]

    def generate(system: str, payload: str, schema: object, **kwargs: object) -> str:
        assert exercise in json.loads(payload)["chunks"][0]["text"]
        return json.dumps({"exercises": [exercise], "precautions": [], "instructions": []})

    monkeypatch.setattr(agentic_retrieval, "retrieve_context", retrieve)
    monkeypatch.setattr(cloudflare_ai, "generate_json", generate)

    for node_id, label in expected.items():
        decision = api_post("/api/decision-tree", {"nodeId": node_id})
        assert decision.status_code == 200
        result = decision.json()
        assert result["complete"]
        diagnosis = DiagnosisNode.model_validate(result["diagnosis"])
        assert diagnosis.clinical_name == label and diagnosis.next_steps
        assert _retrieval_condition(diagnosis) == label

        retrieved.clear()
        plan_request = {
            "diagnosis": result["diagnosis"], "patient_history": "Synthetic wrist assessment",
            "questionnaire": [{"question_id": "q1", "question": "Pain?", "answer": "3"}],
        }
        response = api_post("/api/exercise-plan", plan_request)
        assert response.status_code == 200, response.text
        assert response.json()["exercises"] == ([exercise] if node_id in eligible else [])
        assert retrieved == ([label] if node_id in eligible else [])

    referral = main.decision_tree.get_node("W4920").model_dump(mode="json", by_alias=True)
    referral["clinicalName"] = "Conservative Home Program - Carpal Tunnel Syndrome"
    retrieved.clear()
    response = api_post("/api/exercise-plan", {
        "diagnosis": referral, "patient_history": "Synthetic referral",
        "questionnaire": [{"question_id": "q1", "question": "Pain?", "answer": "3"}],
    })
    assert response.status_code == 200 and response.json()["exercises"] == []
    assert not retrieved
