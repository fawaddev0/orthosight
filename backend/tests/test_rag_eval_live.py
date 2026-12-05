"""Opt-in live acceptance tests; unresolved references always fail."""

from pathlib import Path

import pytest

from rag.evaluation.models import CaseSet
from rag.evaluation.runner import capture_one

CASES = CaseSet.model_validate_json(
    (Path(__file__).parent / "fixtures/rag_eval/shoulder_supported_cases.json").read_text()
).cases


@pytest.mark.rag_live
@pytest.mark.parametrize("case", CASES, ids=[case.id for case in CASES])
def test_live_case(case: object) -> None:
    from rag.evaluation.models import Case

    assert isinstance(case, Case)
    result, _trace = capture_one(case)
    assert result["status"] == "PASS", result
