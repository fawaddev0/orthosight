# MediaPipe posture migration checklist

These tasks are planned, not implemented. Read [plan.md](plan.md) first. Keep each implementation task within roughly five files; split native capture and inference when needed.

## P1 — Establish the current behavior contract

Record the integrated website source revision, hashes, current UI, deterministic input/output cases, existing test failures, and user decisions.

- [ ] Acceptance: Fixtures specify 10-second holds/rests, valid observed time, interruption/reset behavior, retained rest credit, both arms, subject continuity, cue timing, and current overlay behavior.
- [ ] Acceptance: Classify the five observed baseline failures before copying tests; separately identify defects requiring clarification. Platform/runtime/exercise decisions are resolved or explicitly pending.
- [ ] Verification: Reproduce focused web failures; replay controlled sequences against the current implementation and review the contract against source. Do not mark failed tests passed or silently rewrite behavior.

Dependencies: None. Likely files: this plan, new `reference.md`, and synthetic fixture files under `mobile/tests/fixtures/posture/`. Scope: Small documentation/fixture task; split fixture sets if needed.

## P2 — Prove native MediaPipe compatibility

Time-box a device spike to determine whether a maintained native wrapper or local Expo module satisfies the actual Expo-57/RN-0.86.3 contract.

- [ ] Acceptance: A real development build initializes the full model and produces two-pose, timestamped landmark/confidence results on each selected platform.
- [ ] Acceptance: Record chosen package/native SDK versions, camera ownership, model checksum/license, orientation conventions, callback queue, cancellation behavior, and an initial performance sample.
- [ ] Verification: Run dependency diagnostics, native builds, camera allow/deny/start/stop, and late-callback checks. A simulator or package README alone does not pass this gate.

Dependencies: P1; platform/runtime answer. Likely files: a small disposable or retained adapter spike, its native build configuration, and `reference.md`; choose concrete files only after the approach is proven. Scope: Small experiments, maximum 5 files per slice.

## Checkpoint A — Architecture proven

- [ ] The exact native integration works on selected devices; no browser/WASM assumptions or unverified wrapper choice remain.
- [ ] The agreed behavior contract records baseline failures and decisions without changing clinical thresholds.

## P3 — Port landmark geometry and tracking policy

Introduce strict types and port coordinates, side definitions, visibility checks, smoothing primitives, and timing constants.

- [ ] Acceptance: Anatomical arm indices, finite/in-frame validation, visibility thresholds, dimensions, and all current timing constants match the reference.
- [ ] Verification: Run deterministic unit fixtures for normalization, both sides, missing confidence, invalid coordinates, and dimension/orientation conversion; typecheck passes without suppressions.

Dependencies: P1, P2 adapter contract. Likely files: new `core/types.ts`, `geometry.ts`, `exercise-landmarks.ts`, `tracking-policy.ts`, and a focused test. Scope: Medium, 5 files.

## P4 — Port crossover measurement

Port the crossover state machine and quality helper while preserving the current completed-hold behavior.

- [ ] Acceptance: Hold/rest events, release confirmation, interruption handling, retained observed rest credit, and scoring internals agree with reference fixtures.
- [ ] Acceptance: Missing/uncertain/multiple-person observations and invalid timestamps never add time; completed holds are emitted exactly once.
- [ ] Verification: Replay synthetic left/right timelines against web and mobile; compare discrete events exactly and geometry within documented tolerance.

Dependencies: P3. Likely files: new `core/crossover-tracker.ts`, `rep-quality.ts`, focused tracker tests, and tracker fixture data. Scope: Medium, 4 files.

## P5 — Port subject continuity and cue timing

Port body tracking, person continuity, feedback hysteresis, and the minimal session helpers.

- [ ] Acceptance: Subject uncertainty/change and multiple-person cases remain separate from overlay state; cue timing and completed-hold summary match the reference.
- [ ] Verification: Deterministic tests cover subject replacement, delayed corrections, recovery, no-observation gaps, and transitions without cue flicker.

Dependencies: P3, P4. Likely files: new `core/body-tracking.ts`, `person-continuity.ts`, `coach-feedback.ts`, `session.ts`, and focused tests. Scope: Medium, 5 files; split if tests need separate suites.

## P6 — Port overlay state independently

Port the skeleton display state without Canvas drawing or access to native camera resources.

- [ ] Acceptance: Selected joints/connections, smoothing, visibility transitions, subject resets, timestamp resets, and resize resets match the agreed current behavior.
- [ ] Acceptance: Display smoothing never changes the points or time used for hold/rest measurement.
- [ ] Verification: Replay overlay fixtures including occlusion, missing frames, subject changes, and dimension changes; distinguish stale website expectations from intended behavior.

Dependencies: P3, P5. Likely files: new `core/skeleton-overlay.ts`, focused overlay test, and overlay fixtures. Scope: Small, 3 files.

## Checkpoint B — Core parity proven

- [ ] P3–P6 pass deterministic parity checks with recorded source hashes.
- [ ] Lint/typecheck pass; no `any`, disabled tests, weakened thresholds, or clinical-data edits.

## P7 — Implement the Android adapter

Use the proven integration to own camera capture, native MediaPipe inference, bounded results, and preview lifecycle on Android.

- [ ] Acceptance: Camera-only permission, pinned model/SDK, two-pose output, monotonic timestamps, orientation metadata, and explicit lifecycle match the adapter contract.
- [ ] Acceptance: Frames stay native; stale callbacks are rejected and all resources close after partial failure or stop.
- [ ] Verification: Build the development client and run physical-device allow/deny/retry, background, rapid start/stop, and two-person checks; record inference/result-age measurements.

Dependencies: P2. Likely files if local module is chosen: Kotlin module/view, Gradle metadata, module registration, typed TS adapter, and focused adapter tests. Scope: Medium, up to 5 files; split capture from inference if larger.

## P8 — Implement the iOS adapter

Implement the identical contract on iOS; omit this task only if the user selects Android-first scope, and mark iOS deferred rather than complete.

- [ ] Acceptance: Model delivery, camera permission, capture orientation, confidence fields, two-pose output, and callback lifetime match Android's typed interface.
- [ ] Acceptance: App configuration and native module source survive Continuous Native Generation without manual edits to generated application projects.
- [ ] Verification: Install a physical-device development build and repeat permission, interruption, restart, multiple-person, and result-age checks. Record required iOS build/signing access.

Dependencies: P2, P7 shared contract; iOS target decision. Likely files if local module is chosen: Swift module/view, module package metadata, config plugin, `mobile/app.json`, and shared adapter tests. Scope: Medium, up to 5 files; split if needed.

## P9 — Implement session lifecycle and measurement ownership

Connect native pose results to the ported core through one session controller. Deliver throttled display snapshots without tying measurements to React renders.

- [ ] Acceptance: Ready/loading/active/interrupted/error/complete states, explicit Start, Reset, Finish, camera/arm selection, and summary retention behave as specified.
- [ ] Acceptance: Back/blur/background invalidate the generation and stop resources. Delayed initialization/results cannot count or restart capture; foreground requires explicit Start.
- [ ] Verification: Fake-clock/native-event tests cover duplicate/backward/old frames, late model/camera completion, partial failures, permission revocation, rapid transitions, and no background time credit.

Dependencies: P4–P8 for selected platforms. Likely files: new session controller/hook, platform-neutral adapter types, lifecycle tests, and route lifecycle helper/test if needed. Scope: Medium, 3–5 files.

## P10 — Render the native camera overlay

Combine the proven native preview with selected-arm/torso SVG drawing and the independently ported overlay state.

- [ ] Acceptance: Camera crop, scale, orientation, and mirror transforms are identical for preview and skeleton; anatomical left/right never swaps.
- [ ] Acceptance: View resizing and tracking loss clear/reset stale display state without making unavailable joints appear measured.
- [ ] Verification: Test transforms with known landmarks, then verify both arms and front/back cameras where supported on physical devices; profile rendering before adding another drawing dependency.

Dependencies: P6, selected-platform adapters, P9. Likely files: new camera preview wrapper, overlay renderer, transform helper, and focused transform/render tests. Scope: Medium, 4 files.

## Checkpoint C — Real camera session works

- [ ] A complete hold/release/rest sequence works on each target platform without a full UI polish pass.
- [ ] Permission, interruption, cleanup, both-arm alignment, and multiple-person checks have device evidence.

## P11 — Build the coaching screen and video handoff

Implement the current website's phone coaching presentation and connect the shared exercise route context from the UI/video plan.

- [ ] Acceptance: Camera, guidance, timer, selected arm/camera, privacy text, total holds, progress, recent holds, and session actions match the current integrated website.
- [ ] Acceptance: Continue opens the real coach; Back stops the camera and returns to video/results without changing answers or the plan. Invalid context recovers safely.
- [ ] Verification: Component/navigation tests cover active/paused/error/complete states; paired screenshots verify layout and larger text; complete the real video-to-coach journey on devices.

Dependencies: P9, P10; UI/video U5 and U8. Likely files: `src/app/exercises/[exerciseId]/coach.tsx`, new `WorkoutScreen.tsx`, video Continue integration, screen test, integration test. Scope: Medium, 5 files; extract styling as a separate slice if needed.

## P12 — Record physical-device acceptance

Measure and review the actual migration rather than relying solely on mocked camera tests.

- [ ] Acceptance: Every selected platform has evidence for both arms, complete hold/rest cycles, occlusion, multiple people, interruptions, denied/revoked permission, repeated sessions, cleanup, and preserved assessment state.
- [ ] Acceptance: Network inspection shows no frames/landmarks leaving the device. Bundled-model initialization works without network; no recording or persistent landmark storage occurs.
- [ ] Acceptance: On the agreed representative phones, evaluate the proposed 15-results/second and p95-under-150-ms targets over 10 minutes; record memory/thermal results and any approved model/delegate tradeoff.
- [ ] Verification: Run `bun run lint`, `bun run typecheck`, focused pose/video/navigation tests, and existing assessment/storage regressions. Save build/device/model versions, paired screenshots, measurements, and unresolved limits in `reference.md`.

Dependencies: P11. Likely files: evidence/reference files and this checklist; any discovered code defect gets its own focused task and verification. Scope: Small evidence task.

## Checkpoint D — Complete

- [ ] Deterministic core parity, native build compatibility, real-camera acceptance, and the entire recommendation/video/coach journey are verified.
- [ ] No clinical dataset, diagnosis logic, recommendation evidence, or unrelated exercise support changed.
- [ ] Review recorded behavior and device evidence with the user before any separately requested release work.
