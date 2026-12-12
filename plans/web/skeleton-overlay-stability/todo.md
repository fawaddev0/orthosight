# Skeleton overlay stability: implementation checklist

Status: implemented; real-camera review pending. Scope is whole-skeleton visual dropout in the directly integrated crossover workout. Coach-note behavior remains unchanged.

Detailed behavior and files: [plan.md](plan.md). All source paths are relative to `/home/fawad/projects/orthosight`.

## Task 1: Confirm the observed camera path

Dependencies: none. Scope: read-only camera/source diagnosis.

Files to inspect:

- `web/src/features/exercises/WorkoutScreen.jsx`
- `web/src/features/exercises/core/body-tracking.js`

- [ ] Reproduce the entire skeleton disappearing in the actual SLAP/video/Continue workout flow.
- [ ] Identify empty/weak pose, multiple-person output, video freeze, or runtime error at dropout; record uncertainty if the cause cannot be observed directly.
- [x] Confirm that existing coach-note and exercise logic is outside this implementation scope.

Acceptance: distinguish the source's confirmed immediate-clear behavior from any unverified hardware/detector explanation.

Verification: human camera observation plus local source/developer inspection; no raw footage/landmark upload or persistent diagnostics are required.

## Task 2: Add bounded display continuity

Dependency: Task 1. Scope: one new file and one renderer update.

Files:

- `web/src/features/exercises/core/skeleton-overlay.js` — new.
- `web/src/features/exercises/core/body-tracking.js` — `drawBody()` only.

- [x] Implement a display-only cache with 200 ms hold, 200 ms fade, 400 ms absolute maximum age, and light 60 ms coordinate smoothing for consecutive live observations.
- [x] Validate drawable poses, copy points, use semantic live/held/fading/empty states, and never refresh age from a redraw or missing result.
- [x] Add an optional renderer snapshot, isolate skeleton opacity, and respect explicit null points without falling back to raw points.

Acceptance: drawable pose continuity is bounded; guide/box colors are unaffected; original raw body outputs and coach-message logic stay unchanged.

Verification: inspect data ownership, age transitions, and renderer save/restore; human review confirms no whole-skeleton blank on a brief missing result.

## Task 3: Integrate frame aging and cleanup

Dependency: Task 2. Scope: one existing file.

File: `web/src/features/exercises/WorkoutScreen.jsx`.

- [x] Create one overlay helper per active session and feed only fresh detection results; preserve raw bodies for the exercise tracker.
- [x] Age/redraw retained skeleton through unchanged-video and temporarily unready-video paths without duplicate inference or extending freshness.
- [x] Reset overlay for multiple people, subject jump, dimensions/session/camera changes, errors, finish/reset, and unmount; retain existing async generation protections.

Acceptance: visual retention cannot advance exercise measurements; stale skeletons expire without new detections and cannot leak across sessions or people.

Verification: human review for short/long dropout, actual frame exit, frozen video, two people, reentry, Back/Forward, and leaving during camera/model startup.

### Checkpoint: Integrated behavior

- [ ] A brief empty/weak result retains the established skeleton without changing actual measurement inputs.
- [ ] Missing detections do not renew the last reliable pose timestamp.
- [ ] Skeleton fades after 200 ms and expires at 400 ms on the next available rendering callback.
- [ ] Operational/identity/session exits clear retained drawing immediately.
- [ ] Coach-note text/timing and hold/rest scoring remain unchanged.

## Task 4: Human tuning, documentation, and handoff

Dependency: Task 3. Scope: documentation and source/compilation review.

Files:

- `web/README.md`
- `plans/web/skeleton-overlay-stability/human-review.md` — create during handoff.
- `plans/web/skeleton-overlay-stability/plan.md` — update only if implementation decisions change.
- `plans/web/skeleton-overlay-stability/todo.md`

- [ ] Review both arms, ordinary motion/occlusion, narrow/desktop layouts, canvas alignment, real exits, and camera lifecycle.
- [ ] Tune visual constants for the smallest useful grace; reduce/disable smoothing if it creates lag. Document any main-thread stall that needs separate investigation.
- [x] From `web/`, complete `bun run lint` and `bun run build`; record actual camera observations and any pending approval honestly.

Acceptance: documented values match implementation, visual review is recorded, and unperformed hardware approval is not claimed.

Verification: reviewer follows Section 10 of the plan through the current directly integrated workout; confirm no standalone, clinical-data, measurement, or coach-note changes were bundled.

## Final human disposition

- [ ] Full skeleton no longer disappears instantly during brief detection dips.
- [ ] Overlay remains aligned and responsive while live; retained pose does not remain as a prolonged ghost after loss.
- [ ] Multiple people, subject changes, and lifecycle exits clear safely and immediately.
- [ ] Cached/smoothed visual coordinates never feed exercise assessment or timing.
- [x] Human review approved, or remaining adjustments/unknowns documented explicitly.
