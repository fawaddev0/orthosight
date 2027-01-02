"""Build the web exercise-plan response from graph evidence."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from decision_tree import DiagnosisNode
from graphrag.ask import SYSTEM_PROMPT, ask

INSUFFICIENT_EVIDENCE = "Not enough information found to recommend exercises or precautions."
PLAN_PROMPT = SYSTEM_PROMPT + """
Select and rank exercises for the reported symptoms in patient_history and
questionnaire answers. Consider pain location, severity, aggravating movements,
functional limitations and rehab_phase when provided. Use the diagnosis to
limit selection to relevant evidence. Do not infer symptoms from the diagnosis,
unanswered questions or question wording. Exclude exercises that conflict with
reported limitations, precautions or the rehab phase. Choose precautions that
address the reported symptoms and risks. If no exercise is supported for this
presentation, return an empty exercises array.
"""

UPPER_BACK_PRECAUTIONS = {
    "snapping_scapula_syndrome": "Avoid repeatedly raising your arm to make the shoulder blade snap or grind.",
    "snapping_scapula_structural_referral": "Ask the clinician whether your past fracture needs an imaging check.",
    "scapular_dyskinesis": "Keep reaches comfortable. Avoid holding your shoulder blades in a fixed position.",
    "myofascial_pain_syndrome_upper_back": "Avoid pressing hard or repeatedly on sore muscle spots to bring on pain.",
    "upper_crossed_syndrome": "Change positions during desk work. Avoid forcing your head or shoulders against a wall.",
    "scapular_winging_referral": "Avoid wall push-up tests, strong stretches of the muscles along your ribs, and forced overhead lifting.",
    "upper_back_weakness_referral": "Avoid heavy loads or repeated overhead lifting until your arm strength has been checked.",
}


class QuestionnaireResponse(BaseModel):
    question_id: str
    question: str
    answer: str


class AnswerRequest(BaseModel):
    diagnosis: DiagnosisNode
    rehab_phase: Literal["protection", "controlled_motion", "return_to_function"] | None = None
    patient_history: str
    questionnaire: list[QuestionnaireResponse]


class PhasedPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exercises: list[str] = Field(max_length=5)
    precautions: list[str]
    instructions: list[str]

    @field_validator("exercises", "precautions", "instructions")
    @classmethod
    def nonempty_items(cls, values: list[str]) -> list[str]:
        if any(not value.strip() for value in values):
            raise ValueError("Plan items must not be empty.")
        return values


class GeneratedPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exercises: list[str] = Field(max_length=5)
    precautions: list[str]


def generate_phased_plan(request: AnswerRequest) -> PhasedPlan:
    if request.diagnosis.handoff is not None:
        raise ValueError("A plan cannot be generated for a handoff diagnosis.")
    metadata = request.diagnosis.context_updates or {}
    if request.diagnosis.id.startswith("UB"):
        condition_key = metadata.get("conditionKey")
        if not isinstance(condition_key, str) or condition_key not in UPPER_BACK_PRECAUTIONS:
            raise ValueError("An upper-back plan requires a supported upper-back result.")
        precautions = [UPPER_BACK_PRECAUTIONS[condition_key]]
        if metadata.get("referralRequired") is True:
            precautions.insert(0, "Arrange a prompt in-person clinical assessment before starting exercises.")
        if metadata.get("fearAvoidance") == "high":
            precautions.append(
                "It is understandable to worry about movement when you hurt. "
                "Tell your clinician what worries you so you can plan a gradual return to comfortable movement."
            )
        precautions.extend([
            (
                "Call your local emergency number for new or worsening weakness, trouble walking, "
                "new loss of bladder or bowel control, chest pain, or trouble breathing."
            ),
            "Get medical advice today if you develop fever, chills, or constant pain that never eases.",
        ])
        return PhasedPlan(
            exercises=[],
            precautions=precautions,
            instructions=["An exercise plan is pending review and sign-off by a physiotherapist."],
        )
    if request.diagnosis.id.startswith("N4") and "conditionKey" in metadata:
        # Neck patterns lack an approved exercise pathway in the checked-in sources.
        safety_messages = {
            "avoidNeckCollar": "Use a neck collar only if a clinician tells you to.",
            "avoidNeckCracking": "Avoid forceful neck cracking.",
            "avoidHomeNeckTraction": "Avoid devices that pull on your neck at home.",
        }
        precautions = [message for key, message in safety_messages.items() if metadata.get(key) is True]
        return PhasedPlan(exercises=[], precautions=precautions, instructions=[])
    diagnosis = request.diagnosis.clinical_name or request.diagnosis.primary_diagnosis
    question = f"What exercises and precautions are supported for {diagnosis}?"
    context = request.model_dump_json(exclude={"diagnosis"})
    answer = ask(question, system_prompt=PLAN_PROMPT, patient_context=context)
    if answer == INSUFFICIENT_EVIDENCE:
        return PhasedPlan(exercises=[], precautions=[], instructions=[])
    if answer.startswith("```json\n") and answer.endswith("\n```"):
        answer = answer[len("```json\n"):-len("\n```")]
    try:
        generated = GeneratedPlan.model_validate_json(answer)
        return PhasedPlan(
            exercises=generated.exercises,
            precautions=generated.precautions,
            instructions=[],
        )
    except ValidationError as exc:
        raise RuntimeError("The answer model returned an invalid exercise plan.") from exc
