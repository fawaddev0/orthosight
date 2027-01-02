"""Published adhesive capsulitis diagnoses. Clinical ROM is not a self-test."""

import pytest

from clinical.case import PublishedCase, Replay

CASES = (
    PublishedCase(
        name="Kim & Lee",
        source="https://pmc.ncbi.nlm.nih.gov/articles/PMC5315004/",
        visit="Initial PT evaluation, History and Table 1",
        findings=(
            "Age 53. Sudden left shoulder pain when bracing against a fall seven "
            "months earlier, progressive stiffness and repeated waking from pain. "
            "Active/passive flexion 111.7°/116.3°. Rotation was measured in "
            "abduction. No precise pain-map point or complete history checklist."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {
                "ageGroup": "40_to_65",
                "affectedSide": "left",
                "duration": "3_to_9m",
                "onsetType": "sudden_trauma",
                "nightPain": "yes",
            },
        },
        reference="frozen",
    ),
    PublishedCase(
        name="Rose et al.",
        source="https://med-fom-ubcmj.sites.olt.ubc.ca/files/2015/11/ubcmj_1_1_2009_30-33.pdf#page=2",
        visit="Five-month assessment and SOAP note, p. 31",
        findings=(
            "Age 52, diabetes, left shoulder ache radiating down the arm. Pain "
            "3/10 at rest and 9/10 with movement. Behind-back reach S1 versus "
            "T7. Sleep disruption was recorded at the earlier presentation. "
            "Radiation alone does not establish a neck origin."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {
                "ageGroup": "40_to_65",
                "affectedSide": "left",
                "duration": "3_to_9m",
            },
            "3150": {"handBehindBack": "limited"},
        },
        reference="frozen",
    ),
    PublishedCase(
        name="Kirana et al.",
        source="https://ejournal2.unud.ac.id/index.php/mifi/en/article/view/1852",
        visit="Baseline, published abstract, Methods and Results",
        findings=(
            "Age 75, diabetes, eight months of left shoulder pain. Movement "
            "pain 8/10, flexion 90°, QuickDASH 59.1. These do not establish "
            "sleep disturbance, joint feel or assisted motion."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {
                "ageGroup": "over_65",
                "affectedSide": "left",
                "duration": "3_to_9m",
            },
        },
        reference="frozen",
    ),
)


@pytest.mark.parametrize("case", CASES, ids=[case.name for case in CASES])
def test_frozen_shoulder(case: PublishedCase, replay: Replay) -> None:
    replay(case)
