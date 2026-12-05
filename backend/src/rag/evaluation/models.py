"""Validated input records for the shoulder evaluation."""

from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from rag.response_generator import AnswerRequest


class Evidence(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    document_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    printed_page: int = Field(ge=1)
    pdf_page: int = Field(ge=1)
    indexed_book: str = Field(min_length=1)
    section_ids: list[str] = Field(min_length=1)
    excerpt: str = Field(min_length=1)
    qualification: str = Field(min_length=1)


class ConceptGroup(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(min_length=1)
    relation: Literal["all", "any", "examples"]
    members: list[str] = Field(min_length=1)


class Assertion(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(min_length=1)
    kind: Literal["exercise", "precaution"]
    original: str = Field(min_length=1)
    status: Literal["unresolved", "verified"]
    reason: str = Field(min_length=1)
    evidence: list[Evidence] = Field(default_factory=list)
    aliases: list[str] = Field(default_factory=list)
    concepts: list[ConceptGroup] = Field(default_factory=list)

    @model_validator(mode="after")
    def require_evidence(self) -> Self:
        if self.status == "verified" and not self.evidence:
            raise ValueError("verified assertions require evidence")
        if self.status == "verified":
            excerpts = [" ".join(item.excerpt.casefold().split()) for item in self.evidence]
            if any(not alias.strip() or not any(" ".join(alias.casefold().split()) in text for text in excerpts) for alias in self.aliases):
                raise ValueError("verified aliases must appear in source evidence")
        return self


class Case(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: Literal["TC-04", "TC-05", "TC-06", "TC-17", "TC-18", "TC-19"]
    phase: Literal["protection", "controlled_motion", "return_to_function"]
    original_phase: str
    source_reference: dict[str, str | int | list[int]]
    request: AnswerRequest
    assertions: list[Assertion] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_mapping(self) -> Self:
        expected = {
            "TC-04": ("4810", "protection"),
            "TC-05": ("4810", "controlled_motion"),
            "TC-06": ("4810", "return_to_function"),
            "TC-17": ("4820", "protection"),
            "TC-18": ("4820", "controlled_motion"),
            "TC-19": ("4820", "return_to_function"),
        }
        if (self.request.diagnosis.id, self.phase) != expected[self.id]:
            raise ValueError("case diagnosis or phase does not match benchmark mapping")
        ids = [item.id for item in self.assertions]
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate assertion IDs")
        return self


class CaseSet(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    cases: list[Case]

    @model_validator(mode="after")
    def unique_cases(self) -> Self:
        ids = [case.id for case in self.cases]
        if len(ids) != len(set(ids)):
            raise ValueError("duplicate case IDs")
        if len(ids) != 6:
            raise ValueError("exactly six cases required")
        return self


class CandidateEvidence(BaseModel):
    """Unverified source locations; these are not evidence of correctness."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    assertion_id: str = Field(min_length=1)
    status: Literal["unresolved", "verified"]
    document_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    candidate_printed_pages: list[int] = Field(min_length=1)
    candidate_pdf_pages_one_based: list[int] = Field(min_length=1)
    indexed_book: str = Field(min_length=1)
    section_ids: list[str]
    excerpts: list[str]
    qualification: str = Field(min_length=1)


class EvidenceInventory(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    status: Literal["draft_unresolved"]
    assertions: list[CandidateEvidence]
