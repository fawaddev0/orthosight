# Native MediaPipe posture correction migration

## Status and objective

Planning only. Prepared on 2026-12-08 for `feat/migrating-posture-correction-to-mobileapp`, starting at `4134796a360a247fdf899133d9cbd2e2716e012f`. No model, camera, or application integration is implemented by this document.

Migrate the current website's Crossover Arm Stretch coaching into the Expo app: live pose detection, selected-arm tracking, stable skeleton overlay, corrective cues, observed hold/rest timers, completed holds, and session controls. Preserve current behavior while replacing browser-specific capture, inference, rendering, and lifecycle code. Recommendation rendering and demonstration video playback belong to the [UI/video plan](../workout-ui-video-parity/plan.md).

The ordered implementation checklist is [todo.md](todo.md).

## Decisions awaiting user input

Questions have been sent in chat. Proposed defaults remain unconfirmed:

1. Android and iOS are both release targets.
2. Use native on-device MediaPipe, requiring compatible development builds. A WebView alternative would need a revised runtime, permission, offline, and performance plan; it is not interchangeable with this native design.
3. Match the integrated website's current crossover/diagnosis `4860` scope. Do not migrate the standalone prototype's additional exercises unless requested.

Portrait orientation follows the current app configuration. Match the website's phone coaching layout with native safe areas. Do not add voice coaching, model-based reference-video comparison, new clinical thresholds, cloud inference, stored workout history, or additional supported exercises.

## Current behavior and migration boundary

| Responsibility | Verified source | Migration decision |
| --- | --- | --- |
| Integrated screen | `web/src/features/exercises/WorkoutScreen.jsx` | This is the current reference. Historical iframe/proxy plans and `posture-correction/website` are not the integrated UI. |
| Inference | `WorkoutScreen.jsx:110–139`, web dependency `@mediapipe/tasks-vision` `0.10.35` | Replace DOM video/WASM calls with native MediaPipe Tasks. Current model is full float16 revision 1, CPU, two poses, detection/presence/tracking confidence `0.55`. Preserve model and settings initially where supported. |
| Capture | `navigator.mediaDevices`, portrait 720×1280 preference, front-facing camera, no audio | Use one native camera owner. Request camera only when the user starts; do not request microphone or record footage. |
| Measurement | `core/crossover-tracker.js`, `geometry.js`, `exercise-landmarks.js`, `tracking-policy.js` | Port deterministic behavior to typed mobile modules. Measurements use image-space 2D ratios and visibility; world coordinates are not required. |
| Subject continuity | `core/body-tracking.js`, `person-continuity.js`, `session.js` | Preserve no-person/multiple-person/uncertain-subject handling independently from display smoothing. Two-pose detection is necessary for the existing multiple-person guard. |
| Overlay | `core/skeleton-overlay.js`, `body-tracking.js` drawing helper | Port overlay state separately; replace Canvas drawing with native SVG or native drawing. Never feed smoothed display landmarks back into measurement. |
| Cues and summaries | `core/coach-feedback.js`, `rep-quality.js`, `session.js` | Preserve cue timing and completed-hold totals. Internal scores are not new clinical scores or a reason to add a score panel. |
| Mobile | Expo 57, RN 0.86.3, Router, existing SVG/worklets dependencies, development client | Native MediaPipe/camera support is not installed. Validate compatibility before committing to a wrapper or frame-processing package. |

There is no reference-motion dataset or separate patient calibration workflow in the integrated website. The tracker establishes a hold baseline and computes heuristic stability; migrating it does not require extracting landmarks from the demonstration video.

## Baseline conflicts to resolve before porting tests

A focused test run on 2026-12-08 used the existing bundled Node runtime and `vitest run src/features/exercises --reporter=dot` from `web/`. It reported **5 failed and 7 passed tests across 3 failing files**:

- `WorkoutScreen.test.tsx:18` expects the removed “Coach’s note” content.
- `core/crossover-tracker.test.js:15,17` expects no completed hold after a sequence that now satisfies the current timer; assertions fail with `1 !== 0`.
- `core/skeleton-overlay.test.js:11,32` expects `held` while the implementation reports `visible`.

The current source uses **10-second holds and 10-second rests**, while older plans/tests describe other behavior. A separate deterministic check also showed that accumulated valid rest credit survives a long tracking loss while locked. Do not copy historical tests, silently change thresholds, or claim the website suite is green. First classify each mismatch as a stale assertion or an actual behavior defect, record the parity contract, and obtain clarification for any proposed behavior change. The default parity target is the current runtime, including retained observed rest credit; gaps never earn new time. Updating website code/tests is a separate explicit task if needed, not an excuse to hide failures in mobile.

Existing human camera review is still marked `not reviewed` in `plans/web/focused-crossover-tracking/human-review.md`. This plan must produce new device evidence rather than inherit that unverified claim.

## Architecture

### Native capture and inference adapter

Keep a narrow typed interface between React Native and MediaPipe. First perform a real-device compatibility spike against Expo 57/RN 0.86.3 and the New Architecture. Compare a maintained native wrapper with a local Expo module wrapping official Android/iOS Tasks SDKs. Verify supported API versions, native builds, two-pose output, confidence fields, timestamp behavior, and camera ownership before selecting the dependency. Do not assume the browser `@mediapipe/tasks-vision` package runs in React Native.

If no compatible wrapper proves the contract, implement a local module under `mobile/modules/mediapipe-pose/`. Keep generated application-level `mobile/ios` and `mobile/android` directories disposable; native module source belongs in its module, and app configuration belongs in config plugins/app config. A custom module may own both capture and inference so frames stay native; do not mount a second camera preview or assume `expo-camera` provides a raw-frame inference API.

The adapter must provide:

- Explicit start/stop/dispose, supported camera selection, camera permission status, model readiness/error, and a native preview surface.
- Timestamped pose results with normalized landmark coordinates, actual frame width/height, orientation, camera facing, visibility/presence information where available, and a generation/session ID.
- Background inference with bounded in-flight work and frame dropping when busy. Raw frames must not be serialized as base64 or sent through the React state/event loop.
- No raw-frame upload, recording, signed URL logging, or persistent landmarks. Bundle the selected `.task` model with version, source URL, license, and checksum; use an asset copy, never a clinical layer JSON.

Native task SDK releases need not share the web npm version. Pin and record platform versions after the spike. Prefer the current full model and CPU baseline first; GPU or Lite optimizations require measured evidence and another parity check rather than a silent model switch.

### Typed deterministic core

Create mobile-owned modules under `src/features/exercises/core/` with explicit landmark, frame, tracker result, phase, pause reason, feedback, overlay, and completed-hold types. Do not introduce `any`, `@ts-ignore`, copied untyped JSX, or runtime imports from `web/`.

Retain the current module responsibilities. Port in small slices and replay deterministic landmark fixtures against both the original JavaScript and mobile TypeScript. Record source revision and hashes with the fixtures so later web changes are visible. Fixture data should be synthetic; no patient footage is needed.

Normalize coordinates exactly once and preserve MediaPipe's original 33-landmark indexing. Measurement receives unmirrored, correctly oriented image-space points and the true image dimensions. Preview mirroring is a display transform only. Preserve the anatomical left/right selection. For the current arm definition, required joints are both shoulders, both hips, and the selected elbow/wrist; the visibility threshold is `0.4` with finite in-frame coordinates. Missing confidence must not default to “fully visible.” Validate how each native platform reports this information in the spike.

Use a monotonic capture timestamp, converted to seconds for the tracker and milliseconds for cue/overlay clocks. Duplicate, backward, late, missing, or out-of-generation results cannot count hold/rest time. A fresh result that refers to an old captured frame must not advance measurement as if it were current.

### State and lifecycle

The session controller owns the adapter, tracker, continuity, feedback, overlay, and completed holds. React state receives bounded UI snapshots; measurement must not depend on render frequency or `setInterval` countdowns.

Support ready, requesting permission, loading model, active, interrupted, error, and complete states. Start is an explicit user action. Disable arm/camera changes during a running session, matching the website; a new arm or camera selection resets the next set. Reset clears current progress and holds. Finish stops resources and retains the completed set summary in memory. Back returns to video without altering the assessment.

On route blur, Back, backgrounding, interruption, unmount, permission revocation, or camera failure: invalidate the session generation, stop capture/inference, clear pending callbacks, clear the overlay, and prevent further counting. After foregrounding, require explicit restart and do not credit background time. Keep completed holds visible until an explicit reset/new session; do not persist them as clinical history.

Start/stop must be idempotent. A camera or model finishing initialization after disposal must close immediately. Partial initialization failures release every resource and permit retry. The same rules apply to a native result that arrives after Back.

### Coaching UI

Proposed route: `src/app/exercises/[exerciseId]/coach.tsx`, using the same exercise ID and assessment owner as Plan 1. Invalid context returns safely to results/video.

Match the website's narrow layout in order: Back to video/title, portrait camera preview, prominent guidance, camera/arm controls and local-processing copy, Live session/total holds/timer/progress, and the last four completed holds. Preserve the current visible limitations text. Show ready/holding/resting/paused/complete states, reason-specific pause guidance, errors, and Start/Reset/Finish actions. Do not add Good/Bad charts or score controls from the standalone prototype.

Use the existing SVG dependency for the small selected-arm/torso skeleton if the device spike confirms adequate performance. Apply the identical crop/scale/mirror transform to camera and overlay. Handle view resizing without jumps or stale joints. The overlay may smooth display continuity but cannot create measurements during occlusion.

## Behavior acceptance contract

- Preserve the current 10-second hold/rest policy, entry/retention/release thresholds, observed-time counting, release confirmation `0.3 s`, and interruption threshold `0.8 s`. Retained prior rest credit must be explicitly represented in parity fixtures.
- Preserve current cue confirmation `2000 ms`, minimum note visibility `3000 ms`, and recovery `750 ms`; do not spam announcements on every frame.
- Low confidence, missing joints, uncertain framing/position, torso drift, camera gaps, multiple people, and subject discontinuity cannot advance a hold. Rest advances only while observed released posture is valid. Count each completed hold once.
- Preserve both arm selections and multiple-person handling. Mirrored preview never swaps the selected anatomical arm.
- UI follows the website's completed-hold presentation. Internal quality calculations do not silently filter completed holds or add clinical validity claims.
- Lifecycle tests and physical-device checks prove no active camera, late count, or stale overlay after leaving or backgrounding.

## Implementation order and dependencies

1. **P1:** Freeze current behavior, baseline conflicts, fixtures, and user decisions.
2. **P2:** Prove native inference compatibility and select the adapter approach on each target platform. Stop architectural expansion if native builds cannot satisfy the contract.
3. **P3–P6:** Port geometry/policy, tracker, subject continuity/feedback, and overlay state in tested slices.
4. **P7–P8:** Implement platform adapters against the proven interface. Split each platform task further if camera ownership and inference exceed a focused change.
5. **P9–P10:** Implement session lifecycle and native overlay rendering.
6. **P11:** Build the coaching screen and connect Plan 1's Continue/Back route.
7. **P12:** Perform physical-device parity, privacy, performance, and interruption acceptance.

Core porting and native adapter implementation can proceed independently once P1/P2 establish the contract. Camera rendering depends on the adapter and overlay state; the final user journey depends on Plan 1's shared route context. No agent parallelism is required to execute this plan.

## Verification, performance, and release evidence

Use deterministic timestamped fixtures for left/right valid holds, release/rest, short/long gaps, retained rest credit, low visibility, torso drift, multiple subjects, subject replacement, duplicated/out-of-order frames, and reset. Compare phases, pause reasons, progress, completed-hold events, and cue timing against the agreed web reference. Use exact comparison for discrete events and documented floating-point tolerance for geometry.

The current measurement smoother uses a per-frame coefficient (`0.65`), so a different native inference rate can change boundary behavior. Replay representative motion at multiple rates, including 10, 15, and 30 results/second, and record differences. Preserve the current algorithm initially; any change to time-based smoothing needs explicit behavior review and updated parity evidence.

Component tests use fake clocks/native events for late initialization, denial/retry, rapid start/stop, route changes, backgrounding, and stale callbacks. They do not prove camera or model accuracy. Preserve existing assessment/storage regressions and run lint/typecheck on mobile changes.

Physical-device evidence is mandatory for selected platforms. Record OS/device, pinned SDK/model/delegate, build profile, capture/inference dimensions, capture rate, inference rate, result age, UI frame behavior, memory growth, and thermal behavior. Proposed performance targets are at least 15 pose results/second and p95 capture-to-guidance age below 150 ms during a 10-minute session on an agreed representative phone. These are implementation targets, not measured current capabilities; confirm the representative device before acceptance. If full-model CPU misses the target, measure alternatives and document their parity impact before changing the model/delegate.

Check both arms, front/back camera selection where supported, cropped preview mapping, camera denial/revocation, multiple people, partial occlusion, route Back, background/foreground, model failure, repeated sessions, and the final video/coach/result journey. Network inspection must show no camera frames or landmarks leaving the device. With the bundled model, coaching should initialize without network after the app is installed; streaming the demonstration video still needs network.

## Risks and scope changes

- Native wrapper compatibility is unproven for this exact Expo/RN combination. The device spike is the first technical gate, not a promise that a particular package works.
- Different native preprocessing, confidence fields, model delegates, or image orientation can change tracking despite identical JavaScript math. Validate fixtures and physical motion on each platform.
- Existing web tests and historical plans disagree. Fixing actual website behavior is separate scope; never change thresholds merely to make copied tests pass.
- Overlay continuity can conceal measurement uncertainty if the two pipelines are mixed. Keep them separate and test occlusion/gaps explicitly.
- Additional exercises require their own movement contract, assets, fixtures, and device acceptance. The standalone prototype's extra trackers do not establish production mobile support.
- All clinical `layer*.json` data remains read-only. This work changes no diagnosis logic or recommendation evidence.

## Official technical references

- [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker): Android/iOS native Tasks, landmark output, live-stream callbacks, and running modes.
- [Expo native modules](https://docs.expo.dev/modules/overview/) and [local module setup](https://docs.expo.dev/modules/get-started.md): supported Swift/Kotlin integration path if a compatible wrapper is unavailable.
- [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction.md): custom native integration requires a rebuilt development client.
- [Expo SDK 57 camera](https://docs.expo.dev/versions/v57.0.0/sdk/camera/): camera preview/permission capabilities; raw-frame integration must be proven separately.
