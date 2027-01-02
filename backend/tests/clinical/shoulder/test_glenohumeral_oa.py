"""Published glenohumeral osteoarthritis diagnoses, before intervention."""

import pytest

from clinical.case import PublishedCase, Replay

CASES = (
    PublishedCase(
        name="Hagen et al.",
        source="https://pmc.ncbi.nlm.nih.gov/articles/PMC3578434/",
        visit="Patient Presentation, before repeat arthroscopy",
        findings=(
            "Age 46, five years of left shoulder pain, previous debridement. "
            "Lateral and posterior arm symptoms without a single worst spot. "
            "Active external rotation 10°, forward flexion 110°. The examiner "
            "felt crepitation during joint glides."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {
                "ageGroup": "40_to_65",
                "affectedSide": "left",
                "duration": "over_9m",
            },
        },
        reference="ghoa",
    ),
    PublishedCase(
        name="Rupp et al.",
        source="https://pmc.ncbi.nlm.nih.gov/articles/PMC11372959/",
        visit="Initial consultation before the injection series",
        findings=(
            "Age 92, chronic left shoulder pain averaging 9/10. Crepitus and "
            "limited abduction and external rotation on examination. The age "
            "of the radiograph does not establish symptom duration."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {"ageGroup": "over_65", "affectedSide": "left"},
        },
        reference="ghoa",
    ),
    PublishedCase(
        name="Conyer & Sperling",
        source="https://pmc.ncbi.nlm.nih.gov/articles/PMC10625010/",
        visit="Case report, preoperative assessment",
        findings=(
            "Age 68, left shoulder weakness and recurrent pain with crepitus. "
            "The deep ache two years earlier resolved after about two weeks. "
            "Current pain duration and precise site are unclear. Active/passive "
            "elevation 40°/90° does not establish ease of self-assisted lifting."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {"ageGroup": "over_65", "affectedSide": "left"},
        },
        reference="ghoa",
    ),
)


@pytest.mark.parametrize("case", CASES, ids=[case.name for case in CASES])
def test_glenohumeral_oa(case: PublishedCase, replay: Replay) -> None:
    replay(case)
