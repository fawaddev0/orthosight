"""Run with: python -m unittest discover -s tests -p 'test_*.py'.

Core tests need only Python's standard library. The cross-runtime parity test
also needs Node.js, already required by the browser app.
"""
import ast
from collections import Counter
import json
import math
from pathlib import Path
import shutil
import subprocess
import sys
import unittest

from pendulum_tracking import PendulumTracker

ROOT = Path(__file__).resolve().parents[1]


def pose(swing=0, arm="left", mode="forward-backward", shift=0, bend=0):
    points = [[0, 0, 0] for _ in range(33)]
    offset = 0 if arm == "left" else 1
    x, y, rad = 450 + shift, 220, math.radians(swing)
    points[11 + offset] = [x, y, .95]
    points[13 + offset] = [x + 100 * math.sin(rad), y + 100 * math.cos(rad), .95]
    points[15 + offset] = [points[13 + offset][0] + 100 * math.sin(rad + bend),
                           points[13 + offset][1] + 100 * math.cos(rad + bend), .95]
    points[23 + offset] = [650 + shift, 250, .95]
    if mode == "side-to-side":
        points[12 - offset] = [600 + shift, 220, .95]
        points[24 - offset] = [800 + shift, 250, .95]
    return points


def sequence(arm="left", mode="forward-backward", amplitude=12, **extra):
    frames = [{"bodies": [pose(0, arm, mode)], "time": i * .05} for i in range(20)]
    frames += [{"bodies": [pose(amplitude * math.sin(i / 40 * 2 * math.pi), arm, mode, **extra)],
                "time": (20 + i) * .05} for i in range(1, 129)]
    return {"arm": arm, "mode": mode, "frames": frames}


def run_case(case):
    tracker = PendulumTracker(case["arm"], case["mode"])
    for frame in case["frames"]:
        tracker.update(frame["bodies"], 1000, 720, frame["time"])
    return tracker


def voice_namespace():
    """Load the actual pure text functions without initializing TTS or ffmpeg."""
    source = ast.parse((ROOT / "step4_voice_coach.py").read_text(encoding="utf-8"))
    constants = {"NUMBERS", "COUNT_LEAD_S", "RULE_OF", "SHOUT", "FIX", "TIP", "PRAISE", "FOCUS",
                 "PUSHUP_SHOUT", "PUSHUP_FIX", "PUSHUP_TIP", "PUSHUP_FOCUS"}
    functions = {"phrases", "pick", "say_number", "shout_for", "lines_for_person", "summary_line", "write_lines"}
    nodes = [node for node in source.body
             if (isinstance(node, ast.FunctionDef) and node.name in functions)
             or (isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id in constants for t in node.targets))]
    namespace = {"Counter": Counter}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), "step4_voice_coach.py", "exec"), namespace)
    return namespace


class PendulumTests(unittest.TestCase):
    def test_both_modes_and_arms_count_three_continuous_cycles(self):
        for arm in ("left", "right"):
            for mode in ("forward-backward", "side-to-side"):
                with self.subTest(arm=arm, mode=mode):
                    tracker = run_case(sequence(arm, mode))
                    self.assertEqual([r["rep"] for r in tracker.reps], [1, 2, 3])
                    self.assertTrue(all(r["score"] == 100 for r in tracker.reps))
                    self.assertTrue(all(r["arm"] == arm and r["mode"] == mode for r in tracker.reps))

    def test_small_swings_count_but_jitter_does_not(self):
        self.assertEqual(len(run_case(sequence(amplitude=6)).reps), 3)
        self.assertEqual(len(run_case(sequence(amplitude=2)).reps), 0)

    def test_poor_form_rejected_and_numbering_recovers(self):
        tracker = run_case(sequence(shift=85, bend=.2))
        self.assertEqual(tracker.reps, [])
        self.assertTrue(tracker.attempts)
        self.assertTrue(all(not r["valid"] for r in tracker.attempts))
        tracker.reset_tracking()
        for frame in sequence()["frames"]:
            tracker.update(frame["bodies"], 1000, 720, frame["time"] + 20)
        self.assertEqual(tracker.reps[0]["rep"], 1)

    def test_missing_selected_arm_and_multiple_people_do_not_count(self):
        case = sequence("right")
        for frame in case["frames"]:
            frame["bodies"] = [pose()]
        self.assertEqual(run_case(case).reps, [])
        tracker = run_case(sequence())
        tracker.update([pose(), pose()], 1000, 720, 20)
        self.assertIsNone(tracker.reference)
        self.assertIsNone(tracker.pending)

    def test_long_dropout_discards_unfinished_swing(self):
        tracker = PendulumTracker()
        for frame in sequence()["frames"][:40]:
            tracker.update(frame["bodies"], 1000, 720, frame["time"])
        tracker.update([], 1000, 720, 4)
        self.assertIsNone(tracker.pending)
        self.assertEqual(tracker.reps, [])

    def test_circular_mode_rejected(self):
        with self.assertRaises(ValueError):
            PendulumTracker(mode="circular")

    def test_changed_python_files_parse(self):
        for name in ("pendulum_tracking.py", "pendulum_form_score.py", "run_coach.py", "step4_voice_coach.py", "step5_dashboard.py"):
            ast.parse((ROOT / name).read_text(encoding="utf-8"), filename=name)

    def test_cli_exposes_both_modes_and_rejects_circular(self):
        for name in ("run_coach.py", "pendulum_form_score.py"):
            result = subprocess.run([sys.executable, str(ROOT / name), "--help"], cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("side-to-side", result.stdout)
            result = subprocess.run([sys.executable, str(ROOT / name), "unused.mp4", "--mode", "circular"],
                                    cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)

    @unittest.skipUnless(shutil.which("node"), "Node.js is required for browser/Python parity")
    def test_python_matches_browser_counts_scores_and_measurements(self):
        cases = [sequence(arm, mode, amplitude) for arm in ("left", "right")
                 for mode in ("forward-backward", "side-to-side") for amplitude in (2, 6, 12)]
        cases += [sequence(shift=85, bend=.2)]
        result = subprocess.run(["node", str(ROOT / "tests" / "pendulum_reference.mjs")], input=json.dumps(cases),
                                cwd=ROOT, capture_output=True, text=True, check=True)
        references = json.loads(result.stdout)
        for case, reference in zip(cases, references):
            tracker = run_case(case)
            for key, values in (("reps", tracker.reps), ("attempts", tracker.attempts)):
                self.assertEqual(len(values), len(reference[key]))
                for actual, expected in zip(values, reference[key]):
                    for field in ("rep", "score", "category", "valid", "main_fault", "arm", "mode"):
                        self.assertEqual(actual[field], expected[field])
                    for field in ("start_s", "bottom_s", "time_s"):
                        self.assertAlmostEqual(actual[field], expected[field], places=8)
                    for field, value in actual["measured"].items():
                        self.assertAlmostEqual(value, expected["measured"][field], places=8)

    def test_pendulum_voice_uses_swings_and_does_not_praise_depth(self):
        tracker = run_case(sequence())
        rejected = run_case(sequence(shift=85, bend=.2)).attempts[0]
        rejected = {**rejected, "time_s": 1, "start_s": 0}
        person = {"person": 1, "reps": tracker.reps, "attempts": [rejected, *tracker.reps], "average_score": 100}
        report = {"exercise": "pendulum", "people": [person]}
        voice = voice_namespace()
        self.assertEqual(voice["phrases"](report)["unit"], "swings")
        text = " ".join(line["text"] for line in voice["write_lines"](report)).lower()
        self.assertIn("no rep", text)
        self.assertNotIn("deepest", text)
        self.assertNotIn("lower", text)
        self.assertIn("three", text)


if __name__ == "__main__":
    unittest.main()
