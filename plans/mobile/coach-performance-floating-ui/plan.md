# Mobile coach performance and floating controls

## Status and scope

Implementation started 2026-12-08. The floating layout and camera update isolation are implemented. Physical-device performance and visual acceptance remain unverified; see [reference.md](reference.md).

Follow-up: the user reported continued lag and progress resets. The diagnosed tracking and display fixes have been implemented; live-device confirmation and FPS profiling remain pending. See [root-cause.md](root-cause.md) for confirmed rejection/reset paths, the user's symptom evidence, web/mobile differences, and the remaining live timing evidence. Its diagnosis-first sequence takes precedence over the earlier optimization order below. Automated tests remain excluded at the user's request.

Improve the Crossover Arm Stretch coach on the user's phone. Target sustained 12–15 pose results per second with responsive controls. Keep the hold/rest timer, completed reps, and set controls visible without scrolling. Tasks and verification are in [todo.md](todo.md).

Work builds on the current working tree, which already contains uncommitted exercise migration changes. Preserve those changes and the existing migration plans. Limit implementation to the mobile coach, its tests, and these planning documents. Clinical datasets remain read-only.

## Verified starting point

- `mobile/src/features/exercises/WorkoutScreen.tsx` requests `frameLimit={15}` and `callbackFps={15}`. These are rate limits, not evidence that the phone achieves 15 FPS.
- The camera uses the bundled full pose model and `maxPoses={2}`. Detecting a second person supports the existing multiple-person guard.
- Every accepted landmark event calls `setResult`, rerendering the entire scrolling screen. Camera skeleton options and error handlers are recreated during these renders. Their actual cost needs measurement.
- The camera has a 3:4 aspect ratio inside a `ScrollView`. Session controls, hold count, timer, and progress appear below it.
- Installed `expo-mediapipe-pose` 0.3.0 supports independent preview, inference, and callback rates plus `onPerformanceMetrics`. Metrics distinguish analyzer arrivals, completed inferences, and dispatched results; they do not measure display FPS.
- Only the full model is bundled. Lite requires supplying a real local model file; changing the variant alone will fail. The current public camera API has no resolution or GPU-delegate setting.

## Proposed UI contract

Use a viewport-sized camera stage with floating overlays inside safe areas. Preserve the current green palette and bundled fonts. Avoid blur and expensive decorative effects.

- **Top center:** phase label (`Position`, `Hold`, `Rest`, or `Paused`), large countdown when applicable, compact progress bar, and a short coaching cue. Ready, permission, interrupted, complete, and error states remain explicit.
- **Bottom left:** completed rep count above a row containing `Start set` / `End set` and `Reset`. One completed hold equals one completed rep. No target rep count is invented.
- **Top left:** Back to video. Keep it outside the timer's layout region so controls cannot overlap on narrow screens.
- Arm/camera selection and explanatory copy remain available through a compact `Setup & details` panel. Dismiss the panel when starting a set. Disable arm/camera changes during an active set as today.
- No scrolling is required to reach the live timer, reps, or set controls. Secondary details may scroll inside their panel.
- Use at least 48-point controls, readable contrast, dynamic text, and safe-area spacing. Ensure overlays remain usable on small portrait phones and leave the center of the camera unobstructed.

Placement assumption: both the rep counter and set controls belong bottom-left, with reps stacked above the buttons, matching the user's stated locations.

## Performance approach and decision gates

1. **Measure first.** On the affected phone, record device/OS/build, preview/inference/callback configuration, actual inference/result FPS, inference duration, visible stalls, and React render cost. Capture a repeatable 60-second session after warm-up and a five-minute sustained session. Use the same lighting, camera, movement, and build mode before and after. Prefer a release build for final performance claims; label development measurements separately.
2. **Separate camera and presentation updates.** Keep frame validation, continuity, tracker updates, and feedback processing on every accepted result. Isolate the camera from unrelated UI renders, stabilize its options/handlers, and avoid publishing unchanged presentation state. If measurement warrants throttling the timer/progress display, use up to 10 updates per second while publishing phase, pause, error, and completed-rep changes immediately. Never derive earned hold time from a display timer.
3. **Tune rates from evidence.** Start with explicit 30 FPS preview and 15 FPS inference/results. Compare 12 FPS inference/results only if needed. Lower callbacks alone do not reduce native inference cost. Preserve the two-person guard, visibility checks, frame freshness checks, and pause behavior.
4. **Evaluate Lite only if inference remains the bottleneck.** Package Google's matching official Lite asset using a documented local-asset path and compare it with Full on the same phone. Verify pose quality and rep behavior for both arms before retaining it. Do not add native resolution/GPU changes or patch dependencies without evidence that this further work is necessary.
5. **Keep measured wins.** Record before/after numbers for each change. Revert optimizations within measurement noise or with degraded tracking. Reaching the requested limit in configuration is not completion.

## Ordered delivery

1. Establish the device baseline and identify the dominant cost.
2. Reduce measured rendering/event overhead while preserving tracking behavior.
3. Build the fixed camera stage and floating timer/rep/control overlays.
4. If necessary, evaluate the Lite model as a separate measured slice.
5. Run regressions and physical-device acceptance; record evidence and remaining limits.

UI work can proceed after the baseline even if device-specific model evaluation remains unresolved. Do not claim the FPS target is verified without physical-device results.

## Acceptance

- The same phone sustains at least 12 pose results per second, targeting 15, during the measured active session. Record five-minute thermal behavior and any pauses separately.
- Preview remains usable and set/reset controls respond promptly during inference; target visible feedback within 100 ms, measured separately from pose result cadence.
- Timer is top-center; reps and start/end/reset remain bottom-left and visible throughout the set without scrolling.
- Hold/rest accounting remains observation-based. Missing, stale, duplicate, multiple-person, and background frames cannot earn time or reps.
- Both arm choices, front/back cameras, permissions, Back, reset, end set, interruption, and restart retain their existing behavior.
- Mobile tests, lint, and typecheck pass. Native visual and performance checks are recorded separately from mocked tests.

## Risks and unresolved evidence

- The affected phone model and current measured FPS are not yet available. The first implementation task collects them.
- Lite may reduce tracking quality; it remains conditional on comparative evidence.
- Large text and small screens can crowd overlays. Verify the floating layout on-device and move secondary content into the details panel.
- Native camera performance cannot be established from Jest tests or a desktop web preview.

## Sources inspected

- Local installed `expo-mediapipe-pose/docs/api.md`, especially Frame rates and performance, camera props, and model requirements.
- [Version-pinned pose API](https://github.com/YosefHayim/expo-mediapipe-pose/blob/v0.3.0/docs/api.md).
- [Expo SDK 57 camera](https://docs.expo.dev/versions/v57.0.0/sdk/camera/).
- [Expo SDK 57 safe areas](https://docs.expo.dev/versions/v57.0.0/sdk/safe-area-context/).
- [React Native performance guidance](https://reactnative.dev/docs/performance).
