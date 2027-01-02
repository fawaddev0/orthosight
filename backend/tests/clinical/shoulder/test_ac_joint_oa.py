"""Published acromioclavicular osteoarthritis cases."""

import pytest

from clinical.case import PublishedCase, Replay

CASES = (
    PublishedCase(
        name="Chan, patient 1",
        source="https://morthoj.org/2014/v8n2/arthroscopic-resection.pdf#page=1",
        visit="Patient One, p. 59, before strengthening",
        findings=(
            "Age 64, one year of left anterosuperior pain without trauma. "
            "Cross-body testing reproduced focal AC pain. Rotation caused "
            "discomfort. Neither a preferred map point between front and top "
            "nor an unblocked assisted turn is established."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {
                "ageGroup": "40_to_65",
                "affectedSide": "left",
                "duration": "over_9m",
            },
        },
        reference="ac",
    ),
    PublishedCase(
        name="Chan, patient 2",
        source="https://morthoj.org/2014/v8n2/arthroscopic-resection.pdf#page=3",
        visit="Patient Two, p. 61, preoperative assessment",
        findings=(
            "Age 54, four years of worsening right anterosuperior pain. Prior "
            "direct trauma and arthroscopic debridement. Provocation localized "
            "pain to the AC joint. The onset relative to the accident and the "
            "duration of exercise therapy are unclear."
        ),
        responses={
            "0100": "shoulder",
            "0200_shoulder": {
                "ageGroup": "40_to_65",
                "affectedSide": "right",
                "duration": "over_9m",
            },
        },
        reference="ac",
    ),
    PublishedCase(
        name="Gupta et al.",
        source="https://jassm.org/modified-technique-of-indirect-arthroscopic-distal-clavicle-resection/",
        visit="Case report, preoperative presentation",
        findings=(
            "Age 27, wrestler presenting with two years of pain in the right AC "
            "area, mapped to the top of the shoulder. Tenderness and painful "
            "cross-body adduction on examination. Dip training does not establish "
            "onset. Activity modification and injections do not establish a "
            "three-month exercise course."
        ),
        responses={
            "0100": "shoulder",
            "0110": "top_shoulder",
            "0200_shoulder": {
                "ageGroup": "under_40",
                "affectedSide": "right",
                "duration": "over_9m",
            },
        },
        reference="ac",
    ),
)


@pytest.mark.parametrize("case", CASES, ids=[case.name for case in CASES])
def test_ac_joint_oa(case: PublishedCase, replay: Replay) -> None:
    replay(case)
