"""Check that shared CLI choices still reach each merged video runner."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import run_coach


class ExerciseRoutingTests(unittest.TestCase):
    def test_scapula_routes_annotated_starts_and_rejects_missing(self):
        with patch.object(sys, "argv", ["run_coach.py", "unused.mp4", "--exercise", "scapula-setting", "--hold-starts", "0,12"]), patch.object(run_coach, "run", side_effect=RuntimeError("runner reached")) as call:
            with self.assertRaisesRegex(RuntimeError, "runner reached"):
                run_coach.main()
        call.assert_called_once_with("scapula_setting_form_score.py", "unused.mp4", "2", "--hold-starts", "0,12")
        with patch.object(sys, "argv", ["run_coach.py", "unused.mp4", "--exercise", "scapula-setting"]):
            with self.assertRaises(SystemExit):
                run_coach.main()

    def test_each_added_exercise_routes_to_its_runner_with_selected_arm(self):
        runners = {"elbow-extension": "elbow_extension_form_score.py","sleeper-stretch": "sleeper_form_score.py",
                   "crossover-arm-stretch": "crossover_form_score.py",
                   "passive-external-rotation": "external_rotation_form_score.py",
                   "elbow-flexion": "elbow_flexion_form_score.py"}
        root = Path(__file__).resolve().parents[1]
        for exercise, runner in runners.items():
            with self.subTest(exercise=exercise):
                argv = ["run_coach.py", "unused.mp4", "--exercise", exercise, "--arm", "right"]
                with patch.object(sys, "argv", argv), patch.object(run_coach, "run", side_effect=RuntimeError("runner reached")) as call:
                    with self.assertRaisesRegex(RuntimeError, "runner reached"):
                        run_coach.main()
                call.assert_called_once_with(runner, "unused.mp4", "2", "--arm", "right")
                self.assertTrue((root / runner).is_file())


if __name__ == "__main__":
    unittest.main()
