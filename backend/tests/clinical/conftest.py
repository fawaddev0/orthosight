"""Keep diagnostic agreement separate from pytest's software test counts."""

from collections import Counter

import pytest
from simulators.patient_simulator import PatientSimulator, Verdict

from clinical.case import PublishedCase, Replay
from decision_tree import DecisionTree

_RESULTS = pytest.StashKey[list[tuple[Verdict, str]]]()


@pytest.fixture
def replay(pytestconfig: pytest.Config) -> Replay:
    simulator = PatientSimulator(DecisionTree())

    def check(case: PublishedCase) -> None:
        result = simulator.simulate(case.responses)
        verdict = result.verdict(case.reference)
        detail = f"{case.name} ({case.reference}) at {result.path[-1]}"
        if result.unknown:
            detail += f" — unknown {', '.join(result.unknown)}"
        else:
            detail += f" — observed {result.condition or 'no condition'}"
        pytestconfig.stash.setdefault(_RESULTS, []).append((verdict, detail))
        if verdict == "INCONCLUSIVE":
            pytest.skip(f"INCONCLUSIVE — {detail}")
        if verdict == "FAIL":
            pytest.fail(f"{detail}\nPath {result.path}\n{case.visit} — {case.source}")

    return check


def pytest_terminal_summary(
    terminalreporter: pytest.TerminalReporter, config: pytest.Config
) -> None:
    results = config.stash.get(_RESULTS, [])
    if not results:
        return
    terminalreporter.write_sep("=", "Published shoulder cases")
    totals = Counter(verdict for verdict, _ in results)
    for verdict, detail in results:
        terminalreporter.write_line(f"{verdict}  {detail}")
    terminalreporter.write_line(
        f"{totals['PASS']} pass, {totals['FAIL']} fail, "
        f"{totals['INCONCLUSIVE']} inconclusive ({len(results)} cases)"
    )
