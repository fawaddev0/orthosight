"""Build the web exercise-plan response from graph evidence."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from decision_tree import DiagnosisNode
from graphrag.ask import SYSTEM_PROMPT, ask

INSUFFICIENT_EVIDENCE = "Not enough information found to recommend exercises or precautions."
PLAN_PROMPT = SYSTEM_PROMPT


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
