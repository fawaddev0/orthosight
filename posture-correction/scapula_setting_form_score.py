"""Analyze self-confirmed scapula holds: --hold-starts timestamps are required.

python scapula_setting_form_score.py videos/holds.mp4 --hold-starts 0,15
"""
import argparse
import json
from pathlib import Path

import math
from scapula_setting_tracking import ScapulaSettingTracker


def parse_hold_starts(value):
    if not value or not value.strip():
        raise ValueError("--hold-starts requires comma-separated self-confirmed timestamps")
    try:
        starts = [float(part.strip()) for part in value.split(",")]
    except ValueError as exc:
        raise ValueError("--hold-starts must contain numeric timestamps") from exc
    if not all(math.isfinite(t) and t >= 0 for t in starts):
        raise ValueError("--hold-starts must contain finite nonnegative timestamps")
    if any(b-a <= 10 for a, b in zip(starts, starts[1:])):
        raise ValueError("--hold-starts must be ordered and more than 10 seconds apart")
    return starts


def update_annotated_frame(tracker, bodies, width, height, time, starts, next_start):
    # Consume each timestamp once. A late or invalid annotation cannot retry.
    while next_start < len(starts) and time >= starts[next_start]:
        tracker.request_release()
        tracker.reset_tracking()
        tracker.request_start(annotated=True)
        next_start += 1
    return tracker.update(bodies, width, height, time), next_start


def main(video_path, max_people=2, hold_starts=None):
    starts = parse_hold_starts(hold_starts)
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

    tracker = ScapulaSettingTracker()
    next_start = 0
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
        # merged with the subject. This tracker counts one person.
        landmarker = create_landmarker(max(2, max_people))
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            result = landmarker.detect_for_video(
                mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)),
                int(frames * 1000 / fps))
            bodies = [landmarks_to_array(body, w, h).tolist() for body in result.pose_landmarks]
            time = frames / fps
            state, next_start = update_annotated_frame(tracker, bodies, w, h, time, starts, next_start)
            if state.get("points"):
                draw_side_skeleton(frame, np.array(state["points"], dtype=np.float32), state["side"], colour)
                series.append([round(frames / fps, 3), round(state["signal"], 2)])
            writers[1].write(frame)
            accepted = len(tracker.reps)
            average = "not assessed"
            lines = ["SCAPULA SETTING | GUIDED",
                     f"HOLDS {accepted} | {average} | {state['phase']}",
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
        "exercise": "scapula-setting", "verification": "guided-timer",
        "angle_name": "Guided hold progress", "angle_refs": [[0, "start"], [5, "5 s"], [10, "10 s"]],
        "video": str(video), "fps": fps, "duration_s": round(frames / fps, 2),
        "people": [{"person": 1, "colour_bgr": list(colour), "reps": tracker.reps, "attempts": tracker.attempts,
                    "average_score": None,
                    "series": series}] if series else [],
        "cues": [{"time_s": r["time_s"], "person": 1, "rep": r["rep"], "score": r["score"],
                  "valid": r["valid"], "text": r["cue"]} for r in tracker.attempts],
    }
    target = (output / f"{video.stem}_reps.json").resolve()
    if not target.is_relative_to(root):
        raise ValueError("Report path leaves the project")
    with target.open("w", encoding="utf-8") as stream:
        json.dump(report, stream, indent=2)
    print(f"Saved {target}\n{len(tracker.reps)} counted holds (guided)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video")
    parser.add_argument("people", nargs="?", type=int, default=2)
    parser.add_argument("--hold-starts", required=True, help="comma-separated self-confirmed hold start timestamps in seconds")
    args = parser.parse_args()
    try:
        main(args.video, args.people, args.hold_starts)
    except ValueError as exc:
        parser.error(str(exc))
