# Pose model

`pose_landmarker_lite.task` is Google's unmodified MediaPipe Pose Landmarker Lite
float16 model, version 1. It contains the pose detector and landmark detector.

- Source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
- Upstream example: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/web/vision/README.md
- SHA-256: `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`
- License: Apache-2.0; see [LICENSE](LICENSE).

Metro includes `.task` files as assets. The coach loads the bundled asset into
the device cache before mounting the camera and passes its local URI to
`expo-mediapipe-pose`. The app does not fetch models from Google at runtime.
Development builds obtain the asset from Metro; exports include it in the app.
An asset loading failure ends the session instead of falling back to Full.

The coach detects at most one person. It cannot report a second person in frame;
existing continuity checks still guard changes to the tracked person. Preview
remains at 30 FPS with inference and callback limits of 15 FPS. These limits are
requested rates, not measured throughput.
