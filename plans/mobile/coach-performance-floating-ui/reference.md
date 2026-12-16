# Coach implementation and verification

## Implementation

The workout screen now keeps the camera in a viewport-sized stage, with the status and timer near the top and rep count and set controls at the bottom left. Setup and details open separately. The camera component is memoized, its skeleton options and callbacks are stable, and unchanged visible tracker results do not trigger a screen update. Every accepted frame still goes through continuity, tracking, and feedback.

The camera continues to request 30 FPS preview and up to 15 FPS for inference and result callbacks. The full model and two-person detection remain in place. The Lite model has not been evaluated because no inference baseline is available.

For optional device measurement, start the development server with `EXPO_PUBLIC_COACH_METRICS=1`. The native module then logs aggregate camera metrics approximately once per second under `Coach performance`; no images or landmarks are logged. `resultFps` is the actual result-event rate, not display FPS. Disable the variable for normal use.

## Verification and limitations

- Connected Android device identified as Samsung SM-A075F, Android 16. The active application was visible during device discovery.
- A repeatable 60-second baseline, five-minute sustained workout, and before/after comparison were not performed. These require the person and phone to be positioned for the exercise. The 12–15 FPS target and actual benefit of render isolation remain unverified.
- Native layout, accessibility, front/back cameras, and workout behavior have not been verified on the device. iOS has not been checked.
- `bun run lint` and `bun run typecheck` passed. Automated tests were not run at the user's request.

## Follow-up implementation

The mobile tracker now matches the web landmark visibility rule, checks at least two common anchors when confirming a subject change, and preserves an unfinished hold through tracking interruptions up to five seconds. It does not credit unobserved time. Longer interruptions, a confirmed release, multiple people, or a subject discontinuity can still discard an unfinished hold. Tracking pauses show the immediate reason.

The camera now uses a display-only overlay with the web's 60 ms smoothing, 200 ms retention, and fade through 400 ms. Visual points are not used for exercise measurement. Screen presentation updates are limited to approximately 150 ms during ordinary tracking; phase, pause, cue, and completed-rep changes publish immediately.

With `EXPO_PUBLIC_COACH_METRICS=1`, native metrics and aggregate application timing/rejection counts are logged. No camera images or coordinates are logged. Lint and typecheck passed; automated tests were not run at the user's request. Native camera, hold continuity, visual alignment, and FPS changes remain unverified on a physical device. The camera model and rate caps are unchanged; no inference FPS improvement is claimed.
