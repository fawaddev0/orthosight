"""Conservative, partial scoring; unreviewed assertions remain non-passing."""

from pydantic import BaseModel, ConfigDict

from rag.evaluation.models import Assertion, Case, ConceptGroup
from rag.response_generator import Exercise, Precaution


class ReferenceResult(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    passed: bool
    unresolved_ids: list[str]


def score_references(case: Case) -> ReferenceResult:
    unresolved = [item.id for item in case.assertions if item.status != "verified"]
    return ReferenceResult(passed=bool(case.assertions) and not unresolved, unresolved_ids=unresolved)


def check_grounding(
    exercise: Exercise, sources: dict[str, str],
    metadata: dict[str, tuple[str, int, int]] | None = None,
) -> list[str]:
    """Find literal provenance failures; success is not semantic verification."""
    import re

    def fold(value: str) -> str:
        return " ".join(value.casefold().split())

    source = sources.get(exercise.source_section_id)
    if source is None:
        return ["unknown_source"]
    problems: list[str] = []
    if metadata is not None:
        source_meta = metadata.get(exercise.source_section_id)
        if source_meta is None:
            problems.append("missing_source_metadata")
        else:
            book, first_page, last_page = source_meta
            if exercise.source_book != book:
                problems.append("wrong_source_book")
            if (exercise.source_page_start, exercise.source_page_end) != (first_page, last_page):
                problems.append("wrong_source_pages")
    quote = fold(exercise.evidence_quote)
    if not quote or quote not in fold(source):
        problems.append("quote_not_in_source")
    if fold(exercise.name) not in quote:
        problems.append("name_not_in_quote")
    if exercise.instructions and fold(exercise.instructions) not in quote:
        problems.append("unsupported_instruction")
    if exercise.sets is not None and not re.search(rf"\b{exercise.sets}\s+sets?\b", quote):
        problems.append("unsupported_dosage")
    if (exercise.reps is not None
        and not re.search(rf"\b{exercise.reps}\s+(?:reps?|repetitions?)\b", quote)
        and "unsupported_dosage" not in problems):
        problems.append("unsupported_dosage")
    return problems


def match_concept(text: str, verified_alternatives: list[str]) -> bool:
    """Match only complete, explicitly reviewed expressions."""
    candidate = " ".join(text.casefold().split())
    return bool(candidate) and candidate in {
        " ".join(alternative.casefold().split())
        for alternative in verified_alternatives
        if alternative.strip()
    }


def score_retrieval(
    case: Case, sections: list[tuple[str, str]], selected_ids: list[str]
) -> dict[str, dict[str, str | int | bool | None]]:
    """Compare exact reviewed evidence against ranked sections and selection."""
    results: dict[str, dict[str, str | int | bool | None]] = {}
    for assertion in case.assertions:
        if assertion.status != "verified":
            results[assertion.id] = {"status": "UNVERIFIED", "rank": None, "selected": False}
            continue
        rank: int | None = None
        evidence_selected: list[bool] = []
        for evidence in assertion.evidence:
            evidence_found = False
            for index, (section_id, text) in enumerate(sections, start=1):
                if (section_id in evidence.section_ids
                    and " ".join(evidence.excerpt.casefold().split()) in " ".join(text.casefold().split())):
                    if rank is None or index < rank:
                        rank = index
                    evidence_found = evidence_found or section_id in selected_ids
            evidence_selected.append(evidence_found)
        selected = bool(evidence_selected) and all(evidence_selected)
        results[assertion.id] = {
            "status": "PASS" if selected else "FAIL", "rank": rank, "selected": selected
        }
    return results


def score_precaution(
    assertion: Assertion, precaution: Precaution, sources: dict[str, tuple[str, int, int, str]]
) -> bool:
    """Accept only reviewed exact wording and independently checked provenance."""
    if assertion.kind != "precaution" or assertion.status != "verified":
        return False
    if not match_concept(precaution.text, assertion.aliases):
        return False
    source = sources.get(precaution.source_section_id)
    if source is None:
        return False
    book, start, end, text = source
    def fold(value: str) -> str:
        return " ".join(value.casefold().split())
    quote = fold(precaution.evidence_quote)
    if (book != precaution.source_book or (start, end) != (precaution.source_page_start, precaution.source_page_end)
        or not quote or quote not in fold(text) or fold(precaution.text) not in quote):
        return False
    return all(
        precaution.source_section_id in item.section_ids and item.indexed_book == book
        and fold(item.excerpt) in quote
        for item in assertion.evidence
    )


def score_concept_groups(groups: list[ConceptGroup], represented: list[str]) -> dict[str, bool]:
    """Score explicit reviewed concept tokens; example groups are reported separately."""
    results: dict[str, bool] = {}
    for group in groups:
        members = [match_concept(member, represented) for member in group.members]
        if group.relation == "all":
            results[group.id] = all(members)
        elif group.relation == "any":
            results[group.id] = any(members)
        else:
            continue
    return results


def score_exercise(
    assertion: Assertion, exercise: Exercise, sources: dict[str, tuple[str, int, int, str]]
) -> bool:
    """Conservative exact-match control for individually reviewed exercise wording."""
    if assertion.kind != "exercise" or assertion.status != "verified" or assertion.concepts:
        return False
    if not match_concept(exercise.name, assertion.aliases):
        return False
    source = sources.get(exercise.source_section_id)
    if source is None:
        return False
    book, start, end, text = source
    if check_grounding(exercise, {exercise.source_section_id: text},
                       {exercise.source_section_id: (book, start, end)}):
        return False
    quote = " ".join(exercise.evidence_quote.casefold().split())
    return all(
        exercise.source_section_id in item.section_ids and item.indexed_book == book
        and " ".join(item.excerpt.casefold().split()) in quote
        for item in assertion.evidence
    )
