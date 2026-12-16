# Posture migration reference and device gate

Recorded 2026-12-08. Reference commit: `4134796a360a247fdf899133d9cbd2e2716e012f`. This record describes current web behavior; it does not establish clinical validity.

## Source fingerprints (SHA-256)

- `WorkoutScreen.jsx`: `6204332fc1924c850dcfb29d03fa02dc71c8f1f4b603e6acdc4a93b253ce5d91`
- `core/crossover-tracker.js`: `5842c491f2e6bb5c556b0dc24c370ff52d6c094115de8fa94f53e1e25c2609c7`
- `core/geometry.js`: `a1493694e483f7cc65498d7aac3e3aa5592d1e95139dcdc3dd7ab81c247e0cd8`
- `core/exercise-landmarks.js`: `009d0e83facd4914c82abca524b1a02cff67b4aba0620740b0551e91c0f285f4`
- `core/tracking-policy.js`: `bc9455b7409fbcbd48148853f59d556a3fde4a32c631f7c429bc32d2e0a74973`
- `core/body-tracking.js`: `8da5ad53c80e6762686473790216ad3c3b0af5283448589a9e298036a438ac56`
- `core/person-continuity.js`: `c6458d0263bf69288726b27b3712c4342a2a98d1a85ac394f5ffc0e5057662ad`
- `core/session.js`: `f351e3cc04e0dbbc8721d0ec6ad950845db7879f4fa5f0afbd74b747cbbb373e`
- `core/coach-feedback.js`: `b83560b7142c94192274bdb83f1cbe10f77458bf90d74f0f521ce32f4a63c045`
- `core/rep-quality.js`: `6ff38d78e1c1c9223f7ade08af60abe50da8c6184e6232c3d13212ad9098813d`
- `core/skeleton-overlay.js`: `f1b49eabaa1bca73ee342e3a9ceb2954524eeb877cdd877889aedce9ea6e4906`

## Baseline

Ran `vitest run src/features/exercises --reporter=dot` with bundled Node: 7 passed, 5 failed, across 3 files. No web source or tests were changed.

- `WorkoutScreen.test.tsx` expects “Coach’s note”, absent from the current rendered screen. This assertion is stale relative to the current UI.
- Two tracker tests expect zero holds after sequences that already include more than 10 seconds of valid observed pose. The expectations reflect an older duration and are stale against the current 10-second implementation. They do not establish whether every interruption case is correct.
- Two overlay tests expect `held`, while the current implementation reports `visible` for those snapshots. The assertions disagree with current state naming; visual behavior still needs device review.

The current constants are 10 seconds hold, 10 seconds rest, 0.3 seconds release confirmation, 0.8 seconds interruption, 2000 ms correction confirmation, 3000 ms minimum note visibility, and 750 ms recovery. A locked tracker preserves earned rest credit on tracking reset, but missing time does not add credit. Existing tests are not a complete parity fixture set. In particular, device timing, subject continuity, both-arm movement and retained rest need dedicated synthetic replays.

## Compatibility gate

The current environment exposes neither `adb` nor `xcrun`, and no USB device or hardware virtualization was detected. No Android or iOS development build, model initialization, camera permissions, two-person inference, or real-device performance was tested. Expo SDK 57 camera documents preview and capture, but does not establish the required raw-frame inference path. Expo Modules supports native Kotlin/Swift integration, but documentation alone does not prove this application's camera ownership or MediaPipe contract. No adapter, native SDK, or model has been selected or installed.

Platform scope (Android and iOS), native on-device runtime, and diagnosis `4860` scope remain proposed defaults, not independently confirmed decisions. No physical-device acceptance has been performed. Continue in the video screen remains unavailable until a working coach is integrated.

To clear P2, connect representative Android and iOS devices and provide development-build/signing access. Test a candidate wrapper or local module on each device for full-model two-pose output, confidence values, timestamps, orientation, frame ownership, cleanup, and performance. Record SDK/model versions, model checksum and license, device/OS, and results here before implementing dependent architecture.

## Implementation update

The user explicitly requested implementation without waiting for the device gate. The app now uses `expo-mediapipe-pose` 0.3.0 (MIT), Android MediaPipe Tasks 0.10.29 and iOS MediaPipe Tasks 0.10.14. Its bundled full model has SHA-256 `5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1`. Model and upstream notices are supplied in the dependency's `THIRD_PARTY_NOTICES.md`; see the [MediaPipe model documentation](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker). Native builds and camera behavior remain unverified.

The wrapper's timestamp is analyzer receipt wall time, not monotonic sensor capture time. The app rejects out-of-order, duplicate and late results, but this cannot establish exact capture-to-guidance age or protect against every device clock change. Front-camera inference coordinates are mirrored by the wrapper; the tracker reverses that transform for measurement while its native overlay uses the wrapper's preview transform. This mapping and anatomical labels require physical-device validation. The wrapper's built-in overlay is used rather than a port of the website's overlay smoothing, and device performance and behavior parity are not established. The React Native core tests cover basic holds, gaps, multiple people and cue timing; they do not replace full cross-runtime fixture replay or clinical validation.

`adb` is installed outside PATH, but its server could not start in this sandbox (`Operation not permitted`). No device or native build was tested. A new development build is required for the native camera module.
