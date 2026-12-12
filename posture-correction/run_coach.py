"""
Run the whole AI coach on one video: analysis -> voice -> dashboard.

Usage:
    python run_coach.py videos/squat.mp4                          (squats, up to 2 people)
    python run_coach.py videos/pushups.mp4 --exercise pushup
    python run_coach.py videos/squat.mp4 --people 1
    python run_coach.py videos/squat.mp4 --no-voice
Output:
    output/<name>_dashboard.mp4
"""
import argparse
import json
import os
import subprocess
import sys


def run(*args):
    print("\n>>", " ".join(args))
    if subprocess.run([sys.executable, *args]).returncode != 0:
        sys.exit("Stopped: the step above failed.")


def main():
    ap = argparse.ArgumentParser(description="AI coach: one video in, coached dashboard out.")
    ap.add_argument("video")
    ap.add_argument("--exercise", choices=["squat", "pushup", "pendulum", "crossover-arm-stretch", "passive-external-rotation", "sleeper-stretch", "elbow-flexion", "elbow-extension", "scapula-setting"], default="squat")
    ap.add_argument("--arm", choices=["left", "right"], default="left", help="moving arm for shoulder and arm exercises")
    ap.add_argument("--mode", choices=["forward-backward", "side-to-side"], default="forward-backward", help="pendulum movement")
    ap.add_argument("--people", type=int, default=2, help="max people to track (default 2)")
    ap.add_argument("--voice", default=None, help="edge-tts voice, e.g. en-GB-RyanNeural")
    ap.add_argument("--no-voice", action="store_true", help="skip the spoken coach")
    ap.add_argument("--no-music", action="store_true", help="drop the clip's own sound")
    ap.add_argument("--hold-starts", help="comma-separated self-confirmed scapula hold starts in seconds")
    a = ap.parse_args()
    if a.exercise == "scapula-setting":
        from scapula_setting_form_score import parse_hold_starts
        try:
            parse_hold_starts(a.hold_starts)
        except ValueError as exc:
            ap.error(str(exc))
    elif a.hold_starts is not None:
        ap.error("--hold-starts is only valid for scapula-setting")

    analysis = {"scapula-setting": "scapula_setting_form_score.py", "squat": "step3_form_score.py", "pushup": "pushup_form_score.py", "pendulum": "pendulum_form_score.py", "elbow-flexion": "elbow_flexion_form_score.py", "elbow-extension": "elbow_extension_form_score.py", "crossover-arm-stretch": "crossover_form_score.py", "passive-external-rotation": "external_rotation_form_score.py", "sleeper-stretch": "sleeper_form_score.py"}[a.exercise]
    options = ["--arm", a.arm, "--mode", a.mode] if a.exercise == "pendulum" else ["--arm", a.arm] if a.exercise in ("elbow-flexion", "elbow-extension", "crossover-arm-stretch", "passive-external-rotation", "sleeper-stretch") else []
    if a.exercise == "scapula-setting":
        options = ["--hold-starts", a.hold_starts]
    run(analysis, a.video, str(a.people), *options)

    name = os.path.splitext(os.path.basename(a.video))[0]
    with open(f"output/{name}_reps.json") as f:
        report = json.load(f)
    if not any(p["reps"] for p in report["people"]):
        sys.exit(f"\nNo {a.exercise} reps were found, so there's no voice or dashboard to make.\n"
                 "Check the exercise (see the hint above, if any), and that the whole body "
                 "is in frame.")
    if not a.no_voice:
        extra = (["--voice", a.voice] if a.voice else []) + (["--no-music"] if a.no_music else [])
        run("step4_voice_coach.py", a.video, *extra)
    run("step5_dashboard.py", a.video)


if __name__ == "__main__":
    main()
