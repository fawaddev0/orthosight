# Mobile coach implementation checklist

Status: floating layout and camera update isolation implemented; device measurements and acceptance remain pending. Automated tests were excluded at the user’s request. See [plan.md](plan.md) for scope, placement assumptions, and performance gates.

## 1. Measure the affected phone

Enable opt-in native metrics and profile the existing coach before changing its processing or layout.

- [ ] Record device, OS, build mode, camera settings, inference/result FPS, inference duration, render cost, and observed input latency.
- [ ] Save a warm 60-second baseline plus a five-minute sustained run using the same repeatable movement and lighting.
- [ ] Identify whether inference, result delivery, React rendering, or preview dominates; distinguish measured findings from hypotheses.

Verification: physical-device session, native performance metrics, and React profiling. Metrics must not capture camera images or user landmarks in logs.

Dependencies: access to the affected phone for device measurements.

Likely files: `mobile/src/features/exercises/WorkoutScreen.tsx`, new `reference.md` in this directory.

Scope: Small, 2 files.

## 2. Reduce measured coach update overhead

Keep tracking on each valid pose result while reducing unnecessary presentation work.

- [ ] Write focused regression tests before behavior changes. Cover prompt phase/pause/rep updates, stale callbacks after stop/reset, and tracking across 12/15 FPS input.
- [ ] Isolate the camera and stabilize its props where profiling shows benefit. Publish display state only when needed; throttle only presentation updates if justified.
- [ ] Preserve frame freshness, continuity, two-person detection, feedback behavior, and timestamp-based hold/rest accounting.

Verification: from `mobile/`, run `bun run test -- tests/exercises`, then compare device metrics with Task 1. Keep only changes that improve measurements without tracking regressions.

Dependencies: Task 1 baseline.

Likely files: `WorkoutScreen.tsx`, an extracted camera/presentation component if needed, `tests/exercises/workout-screen.test.tsx`, `tests/exercises/tracker.test.ts`.

Scope: Medium, at most 4 files.

## Checkpoint A: Measured update behavior

- [ ] Tests pass and measured changes have evidence.
- [ ] Current inference/result rates and remaining bottleneck are documented.

## 3. Add the floating workout layout

Replace the scrolling primary workout view with the camera stage and requested floating controls.

- [ ] Timer/phase/progress/cue stay top-center. Completed reps appear bottom-left above Start set / End set and Reset.
- [ ] Back and setup/details remain reachable. Controls respect safe areas, large text, narrow portrait widths, and active-session restrictions.
- [ ] Ready, permission request/denial, active hold/rest, paused, interrupted, complete, and camera-error states remain usable without hiding primary controls.

Verification: extend screen tests for start/end/reset and state transitions; compare device screenshots at a narrow width and with large text. Verify no scroll is needed for live controls and the camera subject remains visible.

Dependencies: Task 2 establishes component/update boundaries.

Likely files: `WorkoutScreen.tsx`, a floating controls component and a details component if needed, `tests/exercises/workout-screen.test.tsx`.

Scope: Medium, at most 4 files.

## 4. Evaluate Lite only if native inference limits throughput

If Task 2 meets the performance target, mark this task unnecessary with measured evidence. Otherwise compare the supported Lite model against Full.

- [ ] Package the matching official local Lite model asset using a verified Expo asset path. Do not select Lite without the asset.
- [ ] Compare Full/Lite at 15 FPS, then 12 FPS if needed, with the same two-person limit and unchanged tracking thresholds.
- [ ] Verify both arms, visibility loss, second-person entry, and hold/rest counts. Retain only a measured improvement with acceptable tracking behavior.

Verification: physical-device A/B measurements and tracking scenarios. Rebuild only if the selected asset/dependency/configuration approach requires it. Run focused tests and typecheck after changes.

Dependencies: Task 2 demonstrates a remaining inference bottleneck. Layout work is independent of the model experiment.

Likely files: camera component or `WorkoutScreen.tsx`, local asset loader if necessary, model asset, screen test; Metro/config changes only if required by the verified asset workflow.

Scope: Medium, split further if more than 5 files are needed.

## Checkpoint B: Layout and processing choices

- [ ] Floating controls pass visual checks.
- [ ] Model/rate choices and before/after measurements are documented.

## 5. Complete regression and device acceptance

- [x] Run `bun run lint` and `bun run typecheck` from `mobile/`. Automated tests were not run at the user’s request.
- [ ] Verify Back, permissions, arm/camera selection, end set, reset, restart, background/resume, camera errors, duplicate/stale frames, visibility loss, and multiple people.
- [ ] Repeat warm and sustained measurements on the affected phone; confirm at least 12 result FPS, responsive controls, and always-visible timer/reps/buttons. Record any unverified platform separately.

Verification: save command outcomes, screenshots, device/build details, and measured results in `reference.md`. Mocked tests must not be presented as native performance evidence.

Dependencies: Task 3 and the documented outcome of Task 4.

Likely files: exercise tests and `reference.md`, with targeted fixes only when acceptance identifies a defect.

Scope: Medium; split any newly discovered fix into its own slice.

## Final checkpoint

- [ ] Every retained performance change has a measured benefit.
- [ ] Floating UI meets the requested placement without scrolling.
- [ ] Automated checks pass; device validation and remaining limitations are explicit.
