"""HTTP API for serving the complete clinical decision tree."""

import logging
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from api.exercise_video import router as exercise_video_router
from api.manual_recommendations import add_slap_exercise
from decision_tree import (
    DecisionTree,
    DiagnosisNode,
    InfoNode,
    InvalidChoiceError,
    Node,
    NodeNotFoundError,
    evaluate_step,
)
from rag.phased_plan import (
    ExercisePhase,
    PhasedExercise,
    PhasedPlan,
    generate_phased_plan,
)
from rag.response_generator import AnswerRequest, PlanResponse

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
logger = logging.getLogger(__name__)


class DecisionTreeRequest(BaseModel):
    """Current node and selected answer; omit both to start at the root."""

    model_config = ConfigDict(extra="forbid")

    node_id: str | None = Field(default=None, alias="nodeId")
    answer: str | None = None
    value: str | None = None
    option: str | None = None
    selected_red_flags: list[str] | None = Field(default=None, alias="selectedRedFlags")
    profile: dict[str, str | list[str]] | None = None
    answers: dict[str, str | list[str] | int] | None = None
    patient_context: dict[str, str | list[str] | bool] = Field(default_factory=dict, alias="patientContext")
    layer: int | None = Field(default=None, ge=0, le=4)
    fabq_answers: dict[int, int] | None = Field(default=None, alias="fabqAnswers")
    quickdash_answers: dict[int, int] | None = Field(default=None, alias="quickdashAnswers")


class DecisionTreeRoute(BaseModel):
    """The edge followed by the selected answer or diagnosis bridge."""

    model_config = ConfigDict(populate_by_name=True)

    source_node_id: str = Field(alias="sourceNodeId")
    answer: str | None
    target_node_id: str = Field(alias="targetNodeId")


class DecisionTreeResponse(BaseModel):
    """Current decision node and any resulting route."""

    model_config = ConfigDict(populate_by_name=True)

    node: Node
    next_node: Node | None = Field(alias="nextNode")
    route: DecisionTreeRoute | None
    diagnosis: DiagnosisNode | None
    complete: bool
    patient_context: dict[str, str | list[str] | bool] = Field(alias="patientContext")


app = FastAPI(title="OrthoSight API")
app.include_router(exercise_video_router)
decision_tree = DecisionTree()


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Return a lightweight health response without calling external services."""
    return {"status": "ok"}


@app.post("/api/decision-tree", response_model=DecisionTreeResponse)
def get_decision_tree(request: DecisionTreeRequest) -> DecisionTreeResponse:
    """Return a decision node and advance the tree when an answer is provided."""
    choices = [value for value in (request.answer, request.value, request.option) if value is not None]
    if len(choices) > 1:
        raise HTTPException(status_code=422, detail="Submit only one choice field")
    answer = choices[0] if choices else None
    if request.node_id is None:
        if answer is not None or request.profile is not None or request.answers is not None or request.selected_red_flags is not None:
            raise HTTPException(status_code=422, detail="nodeId is required with answers")
        node = decision_tree.get_root_node(request.layer if request.layer is not None else 0)
    else:
        try:
            node = decision_tree.get_node(request.node_id)
        except NodeNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    profile = request.profile
    fabq_answers = request.fabq_answers
    quickdash_answers = request.quickdash_answers
    if request.answers is not None:
        if profile is not None or fabq_answers is not None or quickdash_answers is not None:
            raise HTTPException(status_code=422, detail="Submit only one answers payload")
        if node.type == "patient_profile":
            if any(isinstance(value, int) for value in request.answers.values()):
                raise HTTPException(status_code=422, detail="Invalid profile answers")
            profile = {key: value for key, value in request.answers.items() if not isinstance(value, int)}
        elif node.type == "questionnaire_eval":
            try:
                scores = {int(key): value for key, value in request.answers.items() if isinstance(value, int)}
                if len(scores) != len(request.answers):
                    raise ValueError("Invalid questionnaire answers")
            except ValueError as exc:
                raise HTTPException(status_code=422, detail="Invalid questionnaire answers") from exc
            if (node.questionnaire_id or "").upper() == "FABQ":
                fabq_answers = scores
            else:
                quickdash_answers = scores
        else:
            raise HTTPException(status_code=422, detail="answers is not valid for this node")
    try:
        next_node = evaluate_step(
            decision_tree, node.id, answer=answer, fabq_answers=fabq_answers,
            quickdash_answers=quickdash_answers, session_state=request.patient_context,
            profile=profile, selected_red_flags=request.selected_red_flags,
        )
    except (InvalidChoiceError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    route = (
        DecisionTreeRoute(
            sourceNodeId=node.id,
            answer=answer,
            targetNodeId=next_node.id,
        )
        if next_node is not None
        else None
    )
    diagnosis: DiagnosisNode | None = None
    if isinstance(node, DiagnosisNode) and next_node is None:
        diagnosis = node
    elif isinstance(next_node, DiagnosisNode) and next_node.handoff is None:
        diagnosis = next_node

    return DecisionTreeResponse(
        node=node,
        nextNode=next_node,
        route=route,
        diagnosis=diagnosis,
        complete=diagnosis is not None or isinstance(node, InfoNode) or isinstance(next_node, InfoNode),
        patientContext=request.patient_context,
    )


@app.post("/api/exercise-plan", response_model=PhasedPlan)
def get_exercise_plan(request: AnswerRequest) -> PhasedPlan:
    """Return evidence-backed exercises for the supplied diagnosis."""
    try:
        plan = generate_phased_plan(request)
        manual = add_slap_exercise(request, PlanResponse(condition_id=request.diagnosis.id,
                                                          status="insufficient_evidence", exercises=[]))
        if manual.exercises and not any(
            item.name.casefold().strip() == "crossover arm stretch"
            for phase in plan.phases for item in phase.exercises
        ):
            item = manual.exercises[0]
            exercise = PhasedExercise(name=item.name, sets=item.sets, reps=None, dosage=None,
                                      precautions=[], source_section_id=item.source_section_id,
                                      evidence_quote=item.evidence_quote)
            plan = plan.model_copy(update={"status": "ready", "phases": [
                *plan.phases, ExercisePhase(name="Unassigned", exercises=[exercise])
            ]})
        return plan
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Exercise-plan generation failed for diagnosis %s", request.diagnosis.id)
        raise HTTPException(
            status_code=500,
            detail="Exercise-plan generation failed. Check backend logs for details.",
        ) from exc
