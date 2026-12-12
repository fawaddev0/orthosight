# Focused crossover tracking: implementation checklist

Status: implementation complete; human camera review and tuning remain pending. Full requirements: [plan.md](plan.md).

Paths are relative to `/home/fawad/projects/orthosight`. Work on the directly integrated web-owned crossover feature, including both arms. Adapt existing uncommitted overlay work; preserve unrelated edits and earlier plans.

## Task 1: Shared relevant-joint and timing definitions

Dependencies: none. Scope: two new files and one existing consumer.

Files:

- `web/src/features/exercises/core/exercise-landmarks.js`
- `web/src/features/exercises/core/tracking-policy.js`
- `web/src/features/exercises/core/crossover-tracker.js`

- [ ] Define both shoulders/hips plus selected elbow/wrist, indexed drawing edges, and torso anchor roles once.
- [ ] Define named measurement/feedback settings and provisional geometry floors; distinguish user-fixed 2000 ms correction timing from engineering tuning values.
- [ ] Use the shared selection for raw measurement validation without compacting indexes or changing scoring/dose.

Acceptance: nonselected joints are irrelevant to required-joint validity; both arms resolve correctly; no inference-speed promise or model/dependency change.

Verification: inspect selected indexes/consumers and run the current screen with each arm; human confirms the same intended measurement inputs.

## Task 2: Person continuity independent of the drawing box

Dependency: Task 1. Scope: one new and three existing files.

Files:

- `web/src/features/exercises/core/person-continuity.js`
- `web/src/features/exercises/core/body-tracking.js`
- `web/src/features/exercises/core/session.js`
- `web/src/features/exercises/WorkoutScreen.jsx`

- [ ] Compare common valid torso-anchor indexes using retained anatomical scale; distinguish compatible/uncertain/discontinuous observations.
- [ ] Pause raw measurement during uncertainty and invalidate incompatible context on confirmed discontinuity/multiple people; keep summaries unchanged.
- [ ] Remove box-center changes as identity evidence and keep required visibility separate from measurement status.

Acceptance: stationary shoulder coordinates with disappearing/returning hips cannot trigger a false new-person reset; uncertain observations cannot advance timing.

Verification: human observes required-joint occlusion/recovery and genuine discontinuity; source review checks confidence-only changes and sparse-anchor handling.

## Task 3: Focused skeleton and framing

Dependency: Task 2. Scope: three existing files.

Files:

- `web/src/features/exercises/core/body-tracking.js`
- `web/src/features/exercises/core/skeleton-overlay.js`
- `web/src/features/exercises/WorkoutScreen.jsx`

- [ ] Draw only shared selected joints/connections with the stable guide; remove the moving body rectangle from the default integrated view.
- [ ] Remove unrelated all-33 validation from the overlay; preserve bounded per-joint aging so fresh shoulders cannot keep missing hips frozen indefinitely.
- [ ] Keep selected overlay caches independent from raw measurement and re-anchor correctly after gaps/discontinuity.

Acceptance: missing head/feet/knees/unselected arm does not blank a usable selected skeleton or affect readiness; cached visuals cannot award time.

Verification: human review of shoulder-to-hip framing, absent unrelated landmarks, missing selected endpoints, fresh reentry, and actual frame exit.

### Checkpoint A: One joint contract

- [ ] Body, exercise, continuity, and drawing consume the same selected-joint definition.
- [ ] No drawing rectangle or unrelated landmark drives person resets.
- [ ] Raw visibility, actual counting, and cached drawing remain distinct.

## Task 4: Resilient hold/rest progress and usable-distance guards

Dependencies: Tasks 1–3. Scope: two existing files.

Files:

- `web/src/features/exercises/core/crossover-tracker.js`
- `web/src/features/exercises/core/tracking-policy.js`

- [ ] Implement hold entry/retention/ambiguity/release with immediate pause, 300 ms confirmed release, and 800 ms compatible interruption grace.
- [ ] Preserve only observed hold/rest time, completed-hold locks, issue baselines, and explicit reset reasons; never join distinct released holds.
- [ ] Replace frame-height size assumptions with reviewed small pixel-quality floors and unchanged dimensionless/score rules.

Acceptance: a near-boundary 2-pixel change cannot instantly erase 10 seconds; no missing/release/gap time counts; rest cannot be skipped by a reset.

Verification: human reviews both arms through small jitter, short/long pauses, definite release, torso reposition, distance changes, and complete observed hold/rest cycles.

## Task 5: Stable semantic coaching

Dependency: Task 4. Scope: one new and two existing files.

Files:

- `web/src/features/exercises/core/coach-feedback.js`
- `web/src/features/exercises/core/crossover-tracker.js`
- `web/src/features/exercises/WorkoutScreen.jsx`

- [ ] Emit semantic note/measurement/pause/reset state instead of relying on rapidly changing raw text.
- [ ] Confirm the same issue for 2 continuous seconds, retain ordinary notes for 3 seconds, and clear confirmed issues after stable recovery without double debounce or stale queues.
- [ ] Keep pause state and essential release/rest/session/error transitions immediate; countdown samples do not restart note timers.

Acceptance: instructions remain readable while measurements remain truthful; a cleared pending issue never appears later.

Verification: human watches sub-2-second issues, sustained issues, competing faults, recovery, note-age conflicts, and hold completion.

## Task 6: Readable exercise status and complete cleanup

Dependency: Task 5. Scope: two existing files.

Files:

- `web/src/features/exercises/WorkoutScreen.jsx`
- `web/src/App.css`

- [ ] Add large live status, frozen-while-paused countdown, stable primary guidance, and concise pause reason at the camera/readout level.
- [ ] Distinguish “Joints visible” from “Holding — counting”; preserve focus/reflow/mirroring and avoid timer announcement spam.
- [ ] Finish no-new-video pause handling, session/arm/camera reset, explicit Back stop, browser unmount cleanup, and late async-resource disposal.

Acceptance: guidance is readable from practical exercise distance; no green visibility signal hides a paused hold; no old session state survives navigation.

Verification: human camera-distance reading at narrow/desktop widths, zoom/keyboard review, frozen camera, and exit/reentry during loading and active holding.

### Checkpoint B: Complete patient flow

- [ ] Tiny movement and brief uncertainty preserve compatible observed progress.
- [ ] Stable notes, large state, and actual measurement agree.
- [ ] Both-arm hold/rest cycles and lifecycle cleanup reviewed with a camera.
- [ ] Pending hardware approval remains explicitly pending where not performed.

## Task 7: Documentation and handoff

Dependency: Task 6. Scope: documentation/review records.

Files:

- `web/README.md`
- `plans/web/focused-crossover-tracking/human-review.md` — new at handoff.
- `plans/web/focused-crossover-tracking/plan.md` — revise only for actual decision changes.
- `plans/web/focused-crossover-tracking/todo.md`

- [ ] Document selected-joint scope, visibility/counting distinctions, all timing values, pause/release rules, and actual direct-flow startup.
- [ ] From `web/`, run `bun run lint` and `bun run build`; preserve unrelated source/working-tree changes.
- [ ] Record actual camera observations, distance/readability, reset reasons, tuned settings, unresolved limitations, and reviewer disposition.

Acceptance: documentation matches implemented behavior; source checks and human review evidence are recorded without claiming unperformed approval.

Verification: reviewer follows plan Section 12 through SLAP result/video/Continue, with both arms and the current API setup.

## Final disposition

- [ ] Exercise-specific joints govern the active integrated feature consistently.
- [ ] Confidence-only changes and irrelevant joints no longer reset the skeleton/person.
- [ ] Valid progress survives brief uncertainty without adding unobserved time or skipping release/rest.
- [ ] Instructions and status are stable and readable at exercise distance.
- [ ] Human review approved, or remaining adjustments/unknowns listed explicitly.
