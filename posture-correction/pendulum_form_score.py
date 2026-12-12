"""Analyze a single person's pendulum video, producing the shared coach report.

python pendulum_form_score.py videos/pendulum.mp4 --arm left --mode forward-backward
"""
import argparse
import json
from pathlib import Path

from pendulum_tracking import MODES, PendulumTracker


def main(video_path, max_people=2, arm="left", mode="forward-backward"):
    # Keep this runner's inputs, generated artifacts and downloaded model in
    # the project. Resolving first also rejects links to external locations.
    root = Path(__file__).resolve().parent
    video = Path(video_path).resolve()
    output = (root / "output").resolve()
    if not video.is_relative_to(root) or not output.is_relative_to(root) or Path.cwd().resolve() != root:
        raise ValueError("Run from the project root with a video inside the project")
    if not video.is_file():
        raise FileNotFoundError(video)
    import cv2
    import mediapipe as mp
    import numpy as np
    from pose_utils import create_landmarker, draw_side_skeleton, landmarks_to_array

    tracker = PendulumTracker(arm, mode)
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        cap.release()
        raise RuntimeError(f"Could not open {video}")
    writers = []
    landmarker = None
    frames, series = 0, []
    colour = (80, 200, 120)
    try:
        fps = cap.get(cv2.CAP_PROP_FPS) or 30
        w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        if w <= 0 or h <= 0:
            raise RuntimeError("Video has invalid dimensions")
        output.mkdir(exist_ok=True)
        stem = video.stem
        for suffix in ("form", "skeleton"):
            target = (output / f"{stem}_{suffix}.mp4").resolve()
            if not target.is_relative_to(root):
                raise ValueError("Output path leaves the project")
            writer = cv2.VideoWriter(str(target), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
            writers.append(writer)
            if not writer.isOpened():
                raise RuntimeError(f"Could not create {target}")
        # Detect at least two so another person cannot silently replace or be
        # merged with the subject. Pendulum deliberately counts one person.
        landmarker = create_landmarker(max(2, max_people))
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            result = landmarker.detect_for_video(
                mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)),
                int(frames * 1000 / fps))
            bodies = [landmarks_to_array(body, w, h).tolist() for body in result.pose_landmarks]
            state = tracker.update(bodies, w, h, frames / fps)
            if state.get("points"):
                draw_side_skeleton(frame, np.array(state["points"], dtype=np.float32), arm, colour)
                series.append([round(frames / fps, 3), round(state["signal"], 2)])
            writers[1].write(frame)
            accepted = len(tracker.reps)
            average = round(sum(r["score"] for r in tracker.reps) / accepted) if accepted else "--"
            lines = [f"PENDULUM | {arm.upper()} | {mode.upper()}",
                     f"REPS {accepted} | SCORE {average} | {state['phase']}",
                     "Multiple people: counting paused" if len(bodies) > 1 else state["cue"]]
            font_scale = max(.3, min(w / 1400, .8))
            spacing = max(20, int(40 * font_scale))
            for i, text in enumerate(lines):
                cv2.putText(frame, text.replace("—", "-"), (12, 25 + i * spacing),
                            cv2.FONT_HERSHEY_SIMPLEX, font_scale, (0, 0, 0), 4, cv2.LINE_AA)
                cv2.putText(frame, text.replace("—", "-"), (12, 25 + i * spacing),
                            cv2.FONT_HERSHEY_SIMPLEX, font_scale, colour, 1, cv2.LINE_AA)
            writers[0].write(frame)
            frames += 1
    finally:
        cap.release()
        for writer in writers:
            writer.release()
        if landmarker is not None:
            landmarker.close()
    if not frames:
        raise RuntimeError("Video contains no readable frames")
    report = {
        "exercise": "pendulum", "arm": arm, "mode": mode,
        "angle_name": "Swing offset", "angle_refs": [[-15, "one side"], [0, "center"], [15, "other side"]],
        "video": str(video), "fps": fps, "duration_s": round(frames / fps, 2),
        "people": [{"person": 1, "colour_bgr": list(colour), "reps": tracker.reps, "attempts": tracker.attempts,
                    "average_score": round(sum(r["score"] for r in tracker.reps) / len(tracker.reps)) if tracker.reps else None,
                    "series": series}] if series else [],
        "cues": [{"time_s": r["time_s"], "person": 1, "rep": r["rep"], "score": r["score"],
                  "valid": r["valid"], "text": r["cue"]} for r in tracker.attempts],
    }
    target = (output / f"{video.stem}_reps.json").resolve()
    if not target.is_relative_to(root):
        raise ValueError("Report path leaves the project")
    with target.open("w", encoding="utf-8") as stream:
        json.dump(report, stream, indent=2)
    print(f"Saved {target}\n{len(tracker.reps)} counted reps ({arm}, {mode})")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video")
    parser.add_argument("people", nargs="?", type=int, default=2)
    parser.add_argument("--arm", choices=("left", "right"), default="left")
    parser.add_argument("--mode", choices=MODES, default=MODES[0])
    args = parser.parse_args()
    main(args.video, args.people, args.arm, args.mode)
