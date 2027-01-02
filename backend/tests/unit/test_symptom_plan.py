import json
from unittest.mock import patch

from decision_tree import DecisionTree, DiagnosisNode
from graphrag.plan import AnswerRequest, QuestionnaireResponse, generate_phased_plan


def test_symptoms_guide_selection_without_changing_retrieval() -> None:
    diagnosis = DecisionTree().get_node("4810_mod_low")
    assert isinstance(diagnosis, DiagnosisNode)
    request = AnswerRequest(
        diagnosis=diagnosis,
        patient_history="Shoulder stiffness",
        questionnaire=[QuestionnaireResponse(
            question_id="reach", question="What hurts?", answer="Reaching overhead"
        )],
    )
    with patch("graphrag.plan.ask", return_value='{"exercises":[],"precautions":[]}') as ask:
        generate_phased_plan(request)
    assert "Reaching overhead" not in ask.call_args.args[0]
    context = json.loads(ask.call_args.kwargs["patient_context"])
    assert context == request.model_dump(mode="json", exclude={"diagnosis"})
    prompt = ask.call_args.kwargs["system_prompt"]
    assert "reported symptoms" in prompt
    assert "questionnaire" in prompt
    assert "Do not invent" in prompt
