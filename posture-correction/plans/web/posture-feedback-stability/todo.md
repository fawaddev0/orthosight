# Directly integrated crossover coach: implementation checklist

Status: planned. Revised on 2026-12-08 against the active web-owned implementation. Implementation and human review items remain open.

Detailed behavior and exact paths: [plan.md](plan.md). All source paths are relative to `/home/fawad/projects/orthosight`.

## Task 1: Shared timing and feedback helpers

Dependencies: none. Scope: three new files.

Files:

- `web/src/features/exercises/core/feedback-policy.js`
- `web/src/features/exercises/core/tracking-stability.js`
- `web/src/features/exercises/core/coach-feedback.js`

- [ ] Define the 2000 ms posture threshold, 3000 ms ordinary note duration, 750 ms confirmed-issue recovery, and 800 ms context/observation continuity budget.
- [ ] Implement independent semantic issue clocks, explicit unknown observations, recovery margins, and one-time context invalidation signals.
- [ ] Implement display priority, immediate exceptions, latest-current-candidate behavior, and explicit session reset without a second correction debounce.

Acceptance: separate issues cannot share time; repeated identical notes do not restart readability; obsolete corrections/results cannot replay later.

Verification: inspect state transitions against Sections 4–6 of the plan; confirm helper contracts fit the existing JS/JSX feature without new dependencies.

## Task 2: Complete tracker-to-screen feedback path

Dependency: Task 1. Scope: three existing files.

Files:

- `web/src/features/exercises/core/crossover-tracker.js`
- `web/src/features/exercises/WorkoutScreen.jsx`
- `web/src/App.css`

- [ ] Add explicit semantic note and measurement-status output while preserving existing result fields.
- [ ] Separate unfinished-hold clearing from issue/baseline state; pause invalid observations immediately and route displayed text through one session-local controller.
- [ ] Keep live measurements/history independent from note timing; add concise paused-status styling and immediate completed-hold/rest guidance.

Acceptance: a brief issue cannot immediately replace the coach note or continually erase its own confirmation; invalid time cannot advance the hold.

Verification: source inspection plus human camera observation for short/sustained issues, the 2-second/3-second interaction, and immediate release/rest guidance.

## Task 3: Camera guidance and direct navigation cleanup

Dependency: Task 2. Scope: two existing files.

Files:

- `web/src/features/exercises/core/body-tracking.js`
- `web/src/features/exercises/WorkoutScreen.jsx`

- [ ] Replace prose matching with status codes and stable ordinary framing guidance while keeping raw readiness/subject discontinuity immediate.
- [ ] Pause measurements on frozen/unready video without advancing confirmation/recovery/hold/rest from wall time alone.
- [ ] Clear feedback and timing state on start/reset/finish/arm change/restart; stop capture before explicit Back and retain idempotent unmount/generation cleanup for browser navigation.

Acceptance: the direct workout exits cleanly during both model loading and active capture; no stale note/timer survives reentry.

Verification: human review through the existing SLAP result, video, Continue, Back, and browser Back/Forward flow; inspect late initialization and cleanup branches.

### Checkpoint A: Active direct integration

- [ ] `web/src/App.tsx` still directly renders the existing `WorkoutScreen.jsx` through the unchanged prop declaration.
- [ ] All changed runtime files are web-owned; no standalone coach source is used as the implementation target.
- [ ] Small movements and brief occlusion do not cause note oscillation; measurement validity remains immediate.
- [ ] Current assessment/history and video entry behavior remain intact.

## Task 4: Crossover hold/rest resilience

Dependencies: Tasks 2–3. Scope: tracker and named policy settings.

Files:

- `web/src/features/exercises/core/crossover-tracker.js`
- `web/src/features/exercises/core/feedback-policy.js`

- [ ] Use crossing `.35` entry / `.18` release as actual state hysteresis; add the proposed `.55` raised-arm release boundary while preserving `.5` entry.
- [ ] Preserve compatible context briefly in ambiguous bands; contribute zero invalid/recovery time; abandon a definite release immediately and expire sustained interruption after 800 ms.
- [ ] Preserve completed-hold lock and observed 30-second rest through tracking interruptions; keep torso issue timing/baseline independent from discarded hold context.

Acceptance: neither boundary jitter nor missing observations creates extra observed time, duplicate holds, joined separate stretches, or skipped rest.

Verification: human camera review for both anatomical arms, entry/retention/release boundaries, short/long interruptions, torso reposition, and complete observed hold/rest sequences.

### Checkpoint B: Measurement and feedback agree

- [ ] A correction requires the same issue to persist continuously for at least 2 seconds.
- [ ] Ordinary note replacement also respects the current note's 3-second duration.
- [ ] A cleared pending correction never appears later.
- [ ] Hold/rest progress and confirmed-issue recovery never advance across unobserved intervals.
- [ ] Essential release/rest instructions remain immediate.

## Task 5: Documentation and human handoff

Dependency: Task 4. Scope: documentation and compilation review.

Files:

- `web/README.md`
- `posture-correction/plans/web/posture-feedback-stability/human-review.md` (new during handoff)
- `posture-correction/plans/web/posture-feedback-stability/plan.md` (only if implementation decisions change)
- `posture-correction/plans/web/posture-feedback-stability/todo.md`

- [ ] Document the actual policy, direct integration, pause behavior, hysteresis, and hold/rest exceptions.
- [ ] From `web/`, complete `bun run lint` and `bun run build`; review the existing app with `bun run dev` or `bun run preview`.
- [ ] Record real hardware/browser observations, both-arm coverage, narrow/desktop layouts, navigation cleanup, and remaining tuning without claiming unperformed approval.

Acceptance: documentation points to active files and current commands; all review results and outstanding work are explicit.

Verification: reviewer follows Section 10 of the plan through the actual SLAP/video/Continue route. No second coach service or separate coach URL is involved.

## Integration anchors: inspect, preserve

- `web/src/App.tsx`
- `web/src/features/exercises/WorkoutScreen.d.ts`
- `web/src/features/assessment/useAssessmentNavigation.ts`
- `web/src/features/assessment/ResultStep.tsx`
- `web/src/features/assessment/ExerciseList.tsx`
- `web/src/features/exercises/core/session.js`
- `web/src/features/exercises/core/geometry.js`
- `web/src/features/exercises/core/rep-quality.js`

The standalone coach, other standalone exercises, backend/mobile/data, dependencies, proxies, and deployment configuration are outside this implementation scope.

## Final human disposition

- [ ] Stable 2-second posture confirmation and 3-second ordinary note readability approved in the integrated workout.
- [ ] Both arms retain correct observed 30-second hold/rest behavior and measurement-paused status.
- [ ] Back/reset/finish/restart and browser navigation release camera/model resources and clear feedback state.
- [ ] Human review approved, or remaining adjustments documented explicitly without claiming approval.
