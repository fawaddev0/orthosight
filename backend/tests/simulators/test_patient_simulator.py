"""Synthetic controls for the evaluator. These are not published cases."""

from copy import deepcopy

import pytest

from decision_tree import DecisionTree, InvalidChoiceError
from simulators.patient_simulator import PatientSimulator, Profile, Responses


@pytest.fixture
def simulator() -> PatientSimulator:
    return PatientSimulator(DecisionTree())


INTAKE: Profile = {
    "mainFeeling": "stiff",
    "onsetType": "gradual",
    "ageGroup": "40_to_65",
    "duration": "3_to_9m",
    "affectedSide": "left",
    "nightPain": "yes",
    "healthHistory": ["none"],
}
BASE: Responses = {
    "0100": "shoulder",
    "0110": "deep_all_around",
    "0200_shoulder": INTAKE,
}


def test_unknown_location_stops_before_profile(simulator: PatientSimulator) -> None:
    result = simulator.simulate({"0100": "shoulder", "0200_shoulder": INTAKE})
    assert result.path == ("0100", "0110")
    assert result.unknown == ("painSubRegion",)
    assert result.verdict("frozen") == "INCONCLUSIVE"


def test_partial_profile_reports_missing_fields(simulator: PatientSimulator) -> None:
    partial = {
        k: v for k, v in INTAKE.items() if k not in {"nightPain", "healthHistory"}
    }
    result = simulator.simulate({**BASE, "0200_shoulder": partial})
    assert result.path[-1] == "0200_shoulder"
    assert result.unknown == ("nightPain", "healthHistory")
    assert result.verdict("ac") == "INCONCLUSIVE"


def test_missing_screen_is_not_a_negative_screen(simulator: PatientSimulator) -> None:
    unknown = simulator.simulate(BASE)
    assert unknown.path[-1] == "100"
    assert unknown.verdict("frozen") == "INCONCLUSIVE"
    screened = simulator.simulate({**BASE, "100": []})
    assert screened.path[-1] == "3000"
    assert screened.verdict("frozen") == "INCONCLUSIVE"


def test_missing_joint_feel_is_not_inferred(simulator: PatientSimulator) -> None:
    result = simulator.simulate(
        {
            **BASE,
            "100": [],
            "3000": "1",
            "3100": "1",
            "3150": {"handBehindBack": "limited"},
        }
    )
    assert result.unknown == ("jointFeel",)
    assert result.verdict("frozen") == result.verdict("ghoa") == "INCONCLUSIVE"


def test_diagnosis_scored_independently_of_reference(
    simulator: PatientSimulator,
) -> None:
    answers: Responses = {
        **BASE,
        "100": [],
        "3000": "1",
        "3100": "1",
        "3150": {"handBehindBack": "limited", "jointFeel": "grinding"},
    }
    original = deepcopy(answers)
    result = simulator.simulate(answers)
    assert result.path == (
        "0100",
        "0110",
        "0200_shoulder",
        "100",
        "3000",
        "3100",
        "3150",
        "4750",
    )
    assert result.verdict("ghoa") == "PASS"
    assert result.verdict("frozen") == "FAIL"
    assert answers == original


def test_terminal_without_reference_label_is_not_a_match(
    simulator: PatientSimulator,
) -> None:
    result = simulator.simulate({**BASE, "100": ["rf_infection"]})
    assert result.path[-1] == "999"
    assert result.verdict("ac") == "FAIL"


def test_invalid_evidence_is_not_inconclusive(simulator: PatientSimulator) -> None:
    with pytest.raises(InvalidChoiceError):
        simulator.simulate({**BASE, "0200_shoulder": {"ageGroup": "bad-value"}})


def test_bad_profile_is_visible_even_if_location_is_unknown(
    simulator: PatientSimulator,
) -> None:
    with pytest.raises(InvalidChoiceError):
        simulator.simulate({"0100": "shoulder", "0200_shoulder": {"ageGroup": "bad"}})


def test_incomplete_history_cannot_include_none_with_known_conditions(
    simulator: PatientSimulator,
) -> None:
    with pytest.raises(InvalidChoiceError):
        simulator.simulate(
            {**BASE, "0200_shoulder": {"healthHistory": ["none", "diabetes"]}}
        )


def test_unreported_rotation_stops_ac_replay(simulator: PatientSimulator) -> None:
    result = simulator.simulate(
        {
            **BASE,
            "0110": "top_shoulder",
            "100": [],
            "3500": "1",
        }
    )
    assert result.path[-1] == "3510"
    assert result.verdict("ac") == "INCONCLUSIVE"
