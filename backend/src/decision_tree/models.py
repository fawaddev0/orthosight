"""Validated, read-only models for the clinical decision tree data."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, model_validator


class TreeModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, strict=True)


class RedFlag(TreeModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1)
    next_node_id: str = Field(alias="nextNodeId", min_length=1)


class Option(TreeModel):
    value: str = Field(min_length=1)
    label: str = Field(min_length=1)
    next_node_id: str = Field(alias="nextNodeId", min_length=1)


class Media(TreeModel):
    views: tuple[str, ...] | None = None
    asset: str
    type: str | None = None
    alt: str | None = None


class ClinicalMeta(TreeModel):
    test_name: str = Field(alias="testName")
    purpose: str


class Hotspot(TreeModel):
    value: str
    label: str
    svg_region_id: str = Field(alias="svgRegionId")
    enabled: bool | None = None
    clinical_hint: str | None = Field(default=None, alias="clinicalHint")
    next_node_id: str = Field(alias="nextNodeId")


class ProfileOption(TreeModel):
    value: str
    label: str


class ProfileField(TreeModel):
    key: str
    label: str
    helper_text: str | None = Field(default=None, alias="helperText")
    input_type: Literal["single_select", "multi_select"] = Field(alias="inputType")
    required: bool
    options: tuple[ProfileOption, ...]


class BodyMapNode(TreeModel):
    id: str
    type: Literal["body_map"]
    title: str
    patient_text: str | None = Field(default=None, alias="patientText")
    media: Media
    save_to: str = Field(alias="saveTo")
    hotspots: tuple[Hotspot, ...]


class PatientProfileNode(TreeModel):
    id: str
    type: Literal["patient_profile"]
    title: str
    patient_text: str | None = Field(default=None, alias="patientText")
    fields: tuple[ProfileField, ...]
    next_node_id: str = Field(alias="nextNodeId")


class ScreeningNode(TreeModel):
    id: str = Field(min_length=1)
    type: Literal["screening"]
    title: str = Field(min_length=1)
    patient_text: str | None = Field(default=None, alias="patientText")
    red_flags: tuple[RedFlag, ...] = Field(alias="redFlags")
    default_next_node_id: str = Field(alias="defaultNextNodeId", min_length=1)


class QuestionNode(TreeModel):
    id: str = Field(min_length=1)
    type: Literal["question"]
    title: str = Field(min_length=1)
    question_text: str = Field(alias="questionText", min_length=1)
    patient_text: str | None = Field(default=None, alias="patientText")
    safety_cue: str | None = Field(default=None, alias="safetyCue")
    options: tuple[Option, ...] = Field(min_length=1)
    clinical_meta: ClinicalMeta | None = Field(default=None, alias="clinicalMeta")


class SelfTestNode(TreeModel):
    id: str
    type: Literal["self_test"]
    title: str
    question_text: str = Field(alias="questionText")
    patient_text: str | None = Field(default=None, alias="patientText")
    safety_cue: str | None = Field(default=None, alias="safetyCue")
    options: tuple[Option, ...]
    media: Media | None = None
    clinical_meta: ClinicalMeta | None = Field(default=None, alias="clinicalMeta")


class QuestionnaireRule(TreeModel):
    condition: str = Field(min_length=1)
    label: str | None = None
    next_node_id: str = Field(alias="nextNodeId", min_length=1)


class RouterNode(TreeModel):
    id: str
    type: Literal["router", "context_eval"]
    title: str
    question_text: str | None = Field(default=None, alias="questionText")
    rules: tuple[QuestionnaireRule, ...]
    options: tuple[Option, ...] | None = None


class QuestionnaireEvalNode(TreeModel):
    id: str = Field(min_length=1)
    type: Literal["questionnaire_eval"]
    title: str = Field(min_length=1)
    questionnaire_id: str | None = Field(
        default=None,
        alias="questionnaireId",
        validation_alias=AliasChoices("questionnaireId", "questionnaire_id"),
        min_length=1,
    )
    rules: tuple[QuestionnaireRule, ...] | None = Field(default=None, min_length=1)
    question_text: str | None = Field(default=None, alias="questionText", min_length=1)
    options: tuple[Option, ...] | None = Field(default=None, min_length=1)

    @model_validator(mode="after")
    def validate_questionnaire_shape(self) -> QuestionnaireEvalNode:
        rule_shape = self.questionnaire_id is not None and self.rules is not None
        option_shape = self.question_text is not None and self.options is not None
        if not rule_shape and not option_shape:
            raise ValueError("questionnaire_eval requires questionnaire rules or question options")
        return self


LAYER_ID_PATTERN = r"^(?:[0-4]|(?:(?:elbow|wrist)_[134]|neck_[1-4]|upper_back_[1-4]))$"


class Handoff(TreeModel):
    next_layer: str = Field(alias="nextLayer", pattern=LAYER_ID_PATTERN)
    next_node_id: str = Field(alias="nextNodeId")


class DiagnosisNode(TreeModel):
    id: str = Field(min_length=1)
    type: Literal["diagnosis"]
    title: str = Field(min_length=1)
    primary_diagnosis: str = Field(alias="primaryDiagnosis", min_length=1)
    differentials: tuple[str, ...] = Field(strict=False)
    confidence_score: int = Field(alias="confidenceScore", ge=0, le=100)
    icd_code: str | None = Field(default=None, alias="icdCode")
    patient_title: str | None = Field(default=None, alias="patientTitle")
    clinical_name: str | None = Field(default=None, alias="clinicalName")
    # HTTP clients send JSON arrays; normalize containers while retaining tuple immutability.
    clinical_differentials: tuple[str, ...] | None = Field(
        default=None, alias="clinicalDifferentials", strict=False
    )
    next_steps: tuple[str, ...] | None = Field(
        default=None, alias="nextSteps", strict=False
    )
    context_updates: dict[str, str | bool] | None = Field(default=None, alias="contextUpdates")
    handoff: Handoff | None = None


class InfoNode(TreeModel):
    id: str
    type: Literal["info"]
    title: str
    patient_title: str | None = Field(default=None, alias="patientTitle")
    patient_text: str | None = Field(default=None, alias="patientText")


Node = Annotated[
    BodyMapNode | PatientProfileNode | RouterNode | ScreeningNode | QuestionNode
    | SelfTestNode | QuestionnaireEvalNode | DiagnosisNode | InfoNode,
    Field(discriminator="type"),
]


class Layer(TreeModel):
    region: str | None = None
    condition_scope: str | None = Field(default=None, alias="conditionScope")
    id: str = Field(pattern=LAYER_ID_PATTERN)
    version: str = Field(min_length=1)
    root_node_id: str = Field(alias="rootNodeId", min_length=1)
    nodes: dict[str, Node]
