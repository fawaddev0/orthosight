"""HTTP API for serving the complete clinical decision tree."""

import logging
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from api.exercise_video import router as exercise_video_router
from decision_tree import (
    DecisionTree,
    DiagnosisNode,
    InfoNode,
    InvalidChoiceError,
    Node,
    NodeNotFoundError,
    evaluate_step,
)
from decision_tree.models import BodyMapNode
from graphrag.plan import (
    AnswerRequest,
    PhasedPlan,
    generate_phased_plan,
)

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
def get_decision_tree(
    request: DecisionTreeRequest,
    include_neck: bool = Query(default=False, alias="includeNeck"),
    include_upper_back: bool = Query(default=False, alias="includeUpperBack"),
) -> DecisionTreeResponse:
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

    if node.id == "0100" and isinstance(node, BodyMapNode):
        if answer == "upper_back" and not include_upper_back:
            raise HTTPException(status_code=422, detail="Upper Back requires includeUpperBack=true")
        hotspots = tuple(
            hotspot.model_copy(update={
                "label": "Neck (Coming Soon)" if include_upper_back else "Neck / Upper Back (Coming Soon)",
                "enabled": False,
                "next_node_id": "0900",
            }) if hotspot.value == "neck" and not include_neck else hotspot
            for hotspot in node.hotspots
            if include_upper_back or hotspot.value != "upper_back"
        )
        node = node.model_copy(update={"hotspots": hotspots})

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
        if not include_neck and node.id == "0100" and answer == "neck":
            next_node = decision_tree.get_node("0900")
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

    if (
        diagnosis is not None
        and diagnosis.id.startswith("UB4")
        and diagnosis.context_updates
        and request.patient_context.get("fearAvoidance") == "high"
    ):
        diagnosis = diagnosis.model_copy(update={
            "context_updates": {**diagnosis.context_updates, "fearAvoidance": "high"},
        })
        if isinstance(next_node, DiagnosisNode) and next_node.id == diagnosis.id:
            next_node = diagnosis

    if (
        diagnosis is not None
        and diagnosis.id.startswith(("N4", "UB4"))
        and diagnosis.context_updates
    ):
        request.patient_context.update(diagnosis.context_updates)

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
        if request.diagnosis.id.startswith(("N4", "UB")):
            result = decision_tree.get_node(request.diagnosis.id)
            if not isinstance(result, DiagnosisNode) or not result.context_updates:
                raise ValueError("A plan requires a supported assessment result.")
            if result.id.startswith("UB4") and (request.diagnosis.context_updates or {}).get("fearAvoidance") == "high":
                result = result.model_copy(update={
                    "context_updates": {**result.context_updates, "fearAvoidance": "high"},
                })
            request = request.model_copy(update={"diagnosis": result})
        return generate_phased_plan(request)
    except NodeNotFoundError as exc:
        raise HTTPException(status_code=422, detail="Unknown assessment result.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Exercise-plan generation failed for diagnosis %s", request.diagnosis.id)
        raise HTTPException(
            status_code=500,
            detail="Exercise-plan generation failed. Check backend logs for details.",
        ) from exc
