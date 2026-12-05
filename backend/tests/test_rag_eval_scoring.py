"""Offline controls for the six-case evaluation inputs."""

from pathlib import Path

import pytest
from pydantic import ValidationError

from rag.evaluation.models import CaseSet

FIXTURES = Path(__file__).parent / "fixtures" / "rag_eval"


def test_case_fixture_has_exactly_six_distinct_cases() -> None:
    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    assert {case.id for case in cases.cases} == {
        "TC-04", "TC-05", "TC-06", "TC-17", "TC-18", "TC-19"
    }
    assert len(cases.cases) == 6
    assert all(case.assertions for case in cases.cases)


def test_duplicate_ids_are_rejected() -> None:
    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    with pytest.raises(ValidationError, match="duplicate"):
        CaseSet(cases=[*cases.cases, cases.cases[0]])


def test_unresolved_source_assertions_prevent_a_pass() -> None:
    from rag.evaluation.scoring import score_references

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    for case in cases.cases:
        result = score_references(case)
        assert not result.passed
        assert set(result.unresolved_ids) == {item.id for item in case.assertions if item.status == "unresolved"}


def test_rejects_verified_assertion_without_source_evidence() -> None:
    from rag.evaluation.models import Assertion

    with pytest.raises(ValidationError, match="verified assertions require evidence"):
        Assertion(id="x", kind="exercise", original="example", status="verified", reason="reviewed")


def test_preflight_reports_all_unresolved_cases_without_service_calls() -> None:
    from rag.evaluation.runner import preflight

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    report = preflight(cases)
    assert set(report) == {case.id for case in cases.cases}
    assert all(result.unresolved_ids for result in report.values())
    assert all(not result.passed for result in report.values())


def test_evidence_inventory_accounts_for_every_assertion() -> None:
    from rag.evaluation.models import EvidenceInventory

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    inventory = EvidenceInventory.model_validate_json((FIXTURES / "source_evidence.json").read_text())
    ids = [record.assertion_id for record in inventory.assertions]
    assert len(ids) == len(set(ids))
    assert set(ids) == {item.id for case in cases.cases for item in case.assertions}
    statuses = {item.id: item.status for case in cases.cases for item in case.assertions}
    assert all(record.status == statuses[record.assertion_id] for record in inventory.assertions)


def test_synthetic_context_has_no_full_expected_assertion() -> None:
    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    for case in cases.cases:
        context = " ".join([case.request.patient_history, *(item.answer for item in case.request.questionnaire)])
        assert all(item.original.casefold() not in context.casefold() for item in case.assertions)
        assert case.request.diagnosis.next_steps is None


def test_capture_preserves_unverified_and_continues_after_error(tmp_path: Path) -> None:
    from rag.evaluation.runner import capture_run, replay_run
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())

    def generate(case: object) -> PlanResponse:
        from rag.evaluation.models import Case
        assert isinstance(case, Case)
        if case.id == "TC-04":
            raise RuntimeError("synthetic failure")
        return PlanResponse(condition_id=case.request.diagnosis.id, status="insufficient_evidence", exercises=[])

    output = tmp_path / "run"
    result = capture_run(cases, output, generate=generate)
    assert len(result) == 6
    assert result[0]["status"] == "ENVIRONMENT_ERROR"
    assert all(row["status"] == "UNVERIFIED" for row in result[1:])
    assert replay_run(output) == result
    with pytest.raises(FileExistsError):
        capture_run(cases, output, generate=generate)


def test_independent_grounding_rejects_wrong_quote_and_invented_dose() -> None:
    from rag.evaluation.scoring import check_grounding
    from rag.response_generator import Exercise

    source = {"section-1": "Pendulum exercise. Perform 2 sets of 5 repetitions."}
    good = Exercise(name="Pendulum exercise", sets=2, reps=5, instructions="", source_section_id="section-1", source_book="book", source_page_start=1, source_page_end=1, evidence_quote=source["section-1"])
    assert check_grounding(good, source) == []
    assert "unknown_source" in check_grounding(good.model_copy(update={"source_section_id": "wrong"}), source)
    assert "quote_not_in_source" in check_grounding(good.model_copy(update={"evidence_quote": "Invented."}), source)
    assert "unsupported_dosage" in check_grounding(good.model_copy(update={"reps": 10}), source)
    assert "unsupported_instruction" in check_grounding(good.model_copy(update={"instructions": "Lift a weight."}), source)


def test_exact_concepts_preserve_negation_direction_and_alternatives() -> None:
    from rag.evaluation.scoring import match_concept

    alternatives = ["unweighted pendulum", "pendulum without weights"]
    assert match_concept("unweighted pendulum", alternatives)
    assert match_concept("pendulum without weights", alternatives)
    assert not match_concept("weighted pendulum", alternatives)
    assert not match_concept("do not perform unweighted pendulum", alternatives)
    assert not match_concept("internal rotation", ["external rotation"])
    assert not match_concept("hold 3 seconds", ["hold 3 minutes"])


def test_replay_rejects_incomplete_run(tmp_path: Path) -> None:
    from rag.evaluation.runner import capture_run, replay_run
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    output = tmp_path / "partial"
    capture_run(cases, output, generate=lambda case: PlanResponse(
        condition_id=case.request.diagnosis.id, status="insufficient_evidence", exercises=[]
    ))
    (output / "01-TC-04.json").unlink()
    with pytest.raises(ValueError, match="incomplete"):
        replay_run(output)


def test_retrieval_coverage_uses_actual_evidence_and_prompt_selection() -> None:
    from rag.evaluation.models import Evidence
    from rag.evaluation.scoring import score_retrieval

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    case = cases.cases[0]
    evidence = Evidence(document_sha256="a" * 64, printed_page=1, pdf_page=1, indexed_book="book", section_ids=["s1"], excerpt="A supported movement.", qualification="Synthetic control")
    assertion = case.assertions[0].model_copy(update={"status": "verified", "evidence": [evidence]})
    unresolved = next(item for item in case.assertions if item.status == "unresolved" and item.id != assertion.id)
    case = case.model_copy(update={"assertions": [assertion, unresolved]})
    result = score_retrieval(case, [("s1", "A supported movement.")], [])
    assert result[assertion.id] == {"status": "FAIL", "rank": 1, "selected": False}
    assert result[unresolved.id]["status"] == "UNVERIFIED"
    assert score_retrieval(case, [("s1", "Different text.")], ["s1"])[assertion.id]["rank"] is None
    assert score_retrieval(case, [("s1", "A supported movement.")], ["s1"])[assertion.id]["status"] == "PASS"


def test_service_failure_does_not_claim_retrieval_quality_failure() -> None:
    from rag.evaluation.models import Evidence
    from rag.evaluation.runner import capture_one

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    case = cases.cases[0]
    evidence = Evidence(document_sha256="a" * 64, printed_page=1, pdf_page=1, indexed_book="book", section_ids=["s1"], excerpt="text", qualification="Synthetic control")
    assertion = case.assertions[0].model_copy(update={"status": "verified", "evidence": [evidence]})
    case = case.model_copy(update={"assertions": [assertion]})

    from rag.response_generator import PlanResponse

    def failed(_case: object) -> PlanResponse:
        raise RuntimeError("unavailable")

    result, _ = capture_one(case, failed)
    retrieval = result["retrieval"]
    assert isinstance(retrieval, dict)
    assert retrieval[assertion.id]["status"] == "NOT_EVALUATED"


def test_replay_accepts_new_rubric_but_rejects_changed_runtime_input(tmp_path: Path) -> None:
    from rag.evaluation.runner import capture_run, replay_run
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    output = tmp_path / "run"
    capture_run(cases, output, generate=lambda case: PlanResponse(
        condition_id=case.request.diagnosis.id, status="insufficient_evidence", exercises=[]
    ))
    assert replay_run(output, cases) == replay_run(output)
    changed = cases.cases[0].model_copy(update={"request": cases.cases[0].request.model_copy(update={"patient_history": "Different context"})})
    modified = CaseSet(cases=[changed, *cases.cases[1:]])
    with pytest.raises(ValueError, match="runtime input"):
        replay_run(output, modified)


def test_capture_reports_unsupported_extra_in_grounding() -> None:
    from rag.evaluation.runner import capture_one
    from rag.response_generator import Exercise, PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    exercise = Exercise(name="Invented", sets=None, reps=None, instructions="", source_section_id="absent", source_book="book", source_page_start=1, source_page_end=1, evidence_quote="Invented")
    result, _ = capture_one(cases.cases[0], lambda case: PlanResponse(condition_id=case.request.diagnosis.id, status="ready", exercises=[exercise]))
    assert result["grounding"] == [{"name": "Invented", "issues": ["unknown_source"]}]


def test_transient_failure_gets_one_retry_and_records_attempts() -> None:
    from rag.evaluation.runner import capture_one
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    attempts = 0

    def intermittent(case: object) -> PlanResponse:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise TimeoutError("temporary")
        return PlanResponse(condition_id="4810", status="insufficient_evidence", exercises=[])

    result, trace = capture_one(cases.cases[0], intermittent)
    assert result["status"] == "UNVERIFIED"
    assert attempts == 2
    assert len(trace["attempts"]) == 2


def test_verified_precaution_is_scored_without_counting_unverified_items() -> None:
    from rag.evaluation.runner import capture_one
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    case = next(item for item in cases.cases if item.id == "TC-17")
    result, _ = capture_one(case, lambda item: PlanResponse(condition_id=item.request.diagnosis.id, status="insufficient_evidence", exercises=[]))
    assertions = {item['id']: item['status'] for item in result['assertions']}
    assert assertions['TC-17-precaution-02'] == 'FAIL'
    assert assertions['TC-17-exercise-01'] == 'UNVERIFIED'


def test_retrieval_requires_all_evidence_fragments_for_grouped_claim() -> None:
    from rag.evaluation.models import Evidence
    from rag.evaluation.scoring import score_retrieval

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    case = cases.cases[0]
    first = Evidence(document_sha256="a" * 64, printed_page=1, pdf_page=1, indexed_book="book", section_ids=["s1"], excerpt="avoid weights", qualification="synthetic")
    second = first.model_copy(update={"excerpt": "use small motions"})
    assertion = case.assertions[0].model_copy(update={"status": "verified", "evidence": [first, second]})
    case = case.model_copy(update={"assertions": [assertion]})
    partial = score_retrieval(case, [("s1", "avoid weights")], ["s1"])
    assert partial[assertion.id]["status"] == "FAIL"
    complete = score_retrieval(case, [("s1", "avoid weights and use small motions")], ["s1"])
    assert complete[assertion.id]["status"] == "PASS"


def test_grounding_rejects_incorrect_source_book_and_page() -> None:
    from rag.evaluation.scoring import check_grounding
    from rag.response_generator import Exercise

    item = Exercise(name="Pendulum exercise", sets=None, reps=None, instructions="", source_section_id="s1", source_book="wrong", source_page_start=9, source_page_end=9, evidence_quote="Pendulum exercise")
    problems = check_grounding(item, {"s1": "Pendulum exercise"}, {"s1": ("book", 1, 2)})
    assert "wrong_source_book" in problems
    assert "wrong_source_pages" in problems


def test_verified_alias_does_not_accept_negation_or_weight_changes() -> None:
    from rag.evaluation.scoring import match_concept

    aliases = ["Pendulum exercises without weights"]
    assert match_concept("Pendulum exercises without weights", aliases)
    assert not match_concept("Pendulum exercises with weights", aliases)
    assert not match_concept("Do not perform pendulum exercises without weights", aliases)


def test_verified_precaution_requires_exact_alias_and_quoted_source() -> None:
    from rag.evaluation.models import Assertion, Evidence
    from rag.evaluation.scoring import score_precaution
    from rag.response_generator import Precaution

    evidence = Evidence(document_sha256="a" * 64, printed_page=1, pdf_page=1, indexed_book="book", section_ids=["s1"], excerpt="Avoid weights.", qualification="synthetic")
    assertion = Assertion(id="a1", kind="precaution", original="avoid weights", status="verified", reason="reviewed", evidence=[evidence], aliases=["Avoid weights."])
    record = Precaution(text="Avoid weights.", source_section_id="s1", source_book="book", source_page_start=1, source_page_end=1, evidence_quote="Avoid weights.")
    assert score_precaution(assertion, record, {"s1": ("book", 1, 1, "Avoid weights.")})
    assert not score_precaution(assertion, record.model_copy(update={"text": "Use weights."}), {"s1": ("book", 1, 1, "Avoid weights.")})
    assert not score_precaution(assertion, record.model_copy(update={"source_book": "wrong"}), {"s1": ("book", 1, 1, "Avoid weights.")})


def test_capture_scores_verified_precaution_only_with_selected_source() -> None:
    import json

    from rag.evaluation.runner import _result
    from rag.response_generator import PlanResponse, Precaution

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    case = next(item for item in cases.cases if item.id == "TC-17")
    assertion = next(item for item in case.assertions if item.id == "TC-17-precaution-02")
    text = assertion.aliases[0]
    precaution = Precaution(text=text, source_section_id="Kisner|p535|1213", source_book="Kisner", source_page_start=535, source_page_end=535, evidence_quote=text)
    response = PlanResponse(condition_id="4820", status="insufficient_evidence", exercises=[], precautions=[precaution])
    section = {"section_id": precaution.source_section_id, "text": text, "book": "Kisner", "page_start": 535, "page_end": 535}
    trace = {"reranked_sections": [{"section": section}], "generator_calls": [{"operation": "generate", "prompt": json.dumps({"evidence": [{"section_id": precaution.source_section_id}]})}]}
    result = _result(case, response, None, trace)
    status = {item['id']: item['status'] for item in result['assertions']}
    assert status[assertion.id] == "PASS"
    assert result['status'] == "UNVERIFIED"


def test_grouped_source_expectation_preserves_alternatives_and_movements() -> None:
    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    case = next(item for item in cases.cases if item.id == 'TC-04')
    assertion = next(item for item in case.assertions if item.id == 'TC-04-exercise-02')
    groups = {item.id: item for item in assertion.concepts}
    assert groups['activity'].relation == 'any'
    assert set(groups['activity'].members) == {'ball rolling', 'rag sliding'}
    assert groups['movement'].relation == 'all'
    assert set(groups['movement'].members) == {'flexion', 'abduction', 'circular motions'}


def test_concept_groups_require_all_or_one_reviewed_member() -> None:
    from rag.evaluation.models import ConceptGroup
    from rag.evaluation.scoring import score_concept_groups

    groups = [ConceptGroup(id='activity', relation='any', members=['ball rolling', 'rag sliding']),
              ConceptGroup(id='directions', relation='all', members=['flexion', 'abduction'])]
    result = score_concept_groups(groups, ['rag sliding', 'flexion', 'abduction'])
    assert result == {'activity': True, 'directions': True}
    assert score_concept_groups(groups, ['rag sliding', 'flexion']) == {'activity': True, 'directions': False}
    assert not score_concept_groups(groups, ['no rag sliding', 'flexion', 'abduction'])['activity']


def test_exercise_coverage_rejects_unreviewed_or_unsupported_claims() -> None:
    from rag.evaluation.models import Assertion, Evidence
    from rag.evaluation.scoring import score_exercise
    from rag.response_generator import Exercise

    evidence = Evidence(document_sha256='a' * 64, printed_page=1, pdf_page=1, indexed_book='book', section_ids=['s1'], excerpt='Table slide.', qualification='synthetic')
    assertion = Assertion(id='a', kind='exercise', original='table slide', status='verified', reason='reviewed', evidence=[evidence], aliases=['Table slide'])
    exercise = Exercise(name='Table slide', sets=None, reps=None, instructions='', source_section_id='s1', source_book='book', source_page_start=1, source_page_end=1, evidence_quote='Table slide.')
    sources = {'s1': ('book', 1, 1, 'Table slide.')}
    assert score_exercise(assertion, exercise, sources)
    assert not score_exercise(assertion, exercise.model_copy(update={'instructions': 'Add weight'}), sources)
    assert not score_exercise(assertion, exercise.model_copy(update={'name': 'Do not perform table slide'}), sources)
    assert not score_exercise(assertion.model_copy(update={'status': 'unresolved'}), exercise, sources)


def test_capture_scores_verified_exercise_with_matching_selected_source() -> None:
    import json

    from rag.evaluation.models import Assertion, Evidence
    from rag.evaluation.runner import _result
    from rag.response_generator import Exercise, PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    base = cases.cases[0]
    evidence = Evidence(document_sha256='a' * 64, printed_page=1, pdf_page=1, indexed_book='book', section_ids=['s1'], excerpt='Table slide.', qualification='synthetic')
    assertion = Assertion(id='a', kind='exercise', original='table slide', status='verified', reason='reviewed', evidence=[evidence], aliases=['Table slide'])
    case = base.model_copy(update={'assertions': [assertion]})
    exercise = Exercise(name='Table slide', sets=None, reps=None, instructions='', source_section_id='s1', source_book='book', source_page_start=1, source_page_end=1, evidence_quote='Table slide.')
    response = PlanResponse(condition_id='4810', status='ready', exercises=[exercise])
    trace = {'reranked_sections': [{'section': {'section_id': 's1', 'text': 'Table slide.', 'book': 'book', 'page_start': 1, 'page_end': 1}}], 'generator_calls': [{'operation': 'generate', 'prompt': json.dumps({'evidence': [{'section_id': 's1'}]})}]}
    result = _result(case, response, None, trace)
    assert result['assertions'] == [{'id': 'a', 'status': 'PASS'}]
    assert result['status'] != 'PASS'


def test_verified_alias_must_be_supported_by_its_source() -> None:
    from rag.evaluation.models import Assertion, Evidence

    evidence = Evidence(document_sha256='a' * 64, printed_page=1, pdf_page=1, indexed_book='book', section_ids=['s1'], excerpt='Avoid weights.', qualification='synthetic')
    with pytest.raises(ValidationError, match='alias'):
        Assertion(id='a', kind='precaution', original='avoid weights', status='verified', reason='reviewed', evidence=[evidence], aliases=['Use weights.'])
    with pytest.raises(ValidationError, match='alias'):
        Assertion(id='a', kind='precaution', original='avoid weights', status='verified', reason='reviewed', evidence=[evidence], aliases=['  '])


def test_semantic_judgments_reject_missing_duplicate_and_fabricated_quotes() -> None:
    from rag.evaluation.judge import validate_judgments

    expected = {"a": "unweighted exercise", "b": "avoid weight"}
    actual = "Pendulum without weights. Avoid loading."
    valid = [
        {"id": "a", "status": "matched", "reason": "same", "output_quote": "Pendulum without weights."},
        {"id": "b", "status": "missing", "reason": "absent", "output_quote": ""},
    ]
    assert len(validate_judgments(expected, actual, valid)) == 2
    with pytest.raises(ValueError, match="IDs"):
        validate_judgments(expected, actual, valid[:1])
    with pytest.raises(ValueError, match="IDs"):
        validate_judgments(expected, actual, [valid[0], valid[0]])
    with pytest.raises(ValueError, match="quote"):
        validate_judgments(expected, actual, [dict(valid[0], output_quote="Invented"), valid[1]])


def test_evaluation_report_scores_all_expected_items_and_errors() -> None:
    from rag.evaluation.judge import summarize_case

    items = [
        {"id": "e1", "kind": "exercise", "original": "exercise", "status": "matched", "reason": "yes", "output_quote": "exercise"},
        {"id": "e2", "kind": "exercise", "original": "other", "status": "uncertain", "reason": "partial", "output_quote": ""},
        {"id": "p1", "kind": "precaution", "original": "avoid weight", "status": "missing", "reason": "absent", "output_quote": ""},
    ]
    result = summarize_case(items, [])
    assert result["status"] == "FAIL"
    assert result["exercise_coverage"] == {"matched": 1, "total": 2}
    assert result["precaution_coverage"] == {"matched": 0, "total": 1}
    assert summarize_case(items[:2], [])["status"] == "REVIEW"
    assert summarize_case(items[:1], [{"issues": ["unknown_source"]}])["status"] == "FAIL"


def test_full_evaluation_reports_six_cases_without_source_review(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from rag.evaluation import judge
    from rag.evaluation.runner import capture_run
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    output = tmp_path / "report"
    capture_run(cases, output, generate=lambda case: PlanResponse(
        condition_id=case.request.diagnosis.id, status="insufficient_evidence", exercises=[]
    ))

    def fake_judge(case: object, response: object, evidence: object) -> list[judge.Judgment]:
        from rag.evaluation.models import Case
        assert isinstance(case, Case)
        return [judge.Judgment(id=item.id, status="missing", reason="not returned", output_quote="")
                for item in case.assertions]

    monkeypatch.setattr(judge, "judge_case", fake_judge)
    report = judge.evaluate_saved(output)
    assert len(report) == 6
    assert all(row["status"] == "FAIL" for row in report)
    assert sum(len(row["items"]) for row in report) == sum(len(case.assertions) for case in cases.cases)
    assert (output / "report.md").is_file()
    assert judge.evaluate_saved(output, use_saved=True) == report


def test_semantic_replay_rejects_missing_captured_case(tmp_path: Path) -> None:
    from rag.evaluation.judge import evaluate_saved
    from rag.evaluation.runner import capture_run
    from rag.response_generator import PlanResponse

    cases = CaseSet.model_validate_json((FIXTURES / "shoulder_supported_cases.json").read_text())
    output = tmp_path / "partial"
    capture_run(cases, output, generate=lambda case: PlanResponse(
        condition_id=case.request.diagnosis.id, status="insufficient_evidence", exercises=[]
    ))
    (output / "01-TC-04.json").unlink()
    with pytest.raises(ValueError, match="incomplete"):
        evaluate_saved(output)
