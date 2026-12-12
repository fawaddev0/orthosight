# Plan: focused joints and resilient crossover coaching

Status: planning only. Created 2026-12-08. No product implementation is performed by this document.

## 1. Outcome and scope

Use only exercise-relevant joints throughout the integrated Crossover Arm Stretch experience. Prevent irrelevant landmark changes from removing the skeleton or falsely resetting the person. Preserve valid hold progress through brief measurement uncertainty. Provide stable instructions that can be read from exercise distance.

The active application is `web/`, using Vite/React. `web/src/App.tsx` directly renders `web/src/features/exercises/WorkoutScreen.jsx` after SLAP result `4860`, the crossover video, and Continue. The implementation is web-owned; no iframe, second server, or standalone coach integration is needed.

Cover both anatomical arms for crossover only. The current model still estimates its full landmark set. Selection occurs in application validation, continuity, drawing, and exercise calculations; this change does not promise a lower model inference cost. Retain the model, delegate, camera permissions, score formulas, 30-second observed hold/rest durations, and exercise instructions.

Human camera review is the behavior-approval method. Include source inspection, lint, and build, with no automated-test tasks or new test files in this plan, as requested earlier by the user.

All paths below are relative to `/home/fawad/projects/orthosight`.

### Relationship to earlier work

This is the coordinated follow-up plan for the newly diagnosed problems. Existing skeleton-cache changes are already present in the working tree and must be adapted, not recreated or reverted. Earlier skeleton/coach-note documents remain historical context; do not execute their conflicting whole-body assumptions or duplicate their helpers. Their open work and unrelated working-tree changes are not overwritten by this planning pass.

## 2. Confirmed defects and evidence limits

| Finding | Current location | Consequence |
| --- | --- | --- |
| Drawing bounds include every confident landmark. | `web/src/features/exercises/core/body-tracking.js`, `BodyTracker.update()` | The box shrinks/expands when unrelated joints gain/lose confidence. |
| Person-change detection compares that changing box's center. | Same file, `jump` calculation | Confidence changes alone can trigger `subjectChanged`, clear the overlay, and reset hold context. |
| Overlay acceptance validates all 33 coordinate tuples. | `web/src/features/exercises/core/skeleton-overlay.js`, `observe()` | An unusable unrelated joint can reject an otherwise drawable exercise pose. |
| One frame outside hold entry clears `pending`. | `web/src/features/exercises/core/crossover-tracker.js`, `if (!pose)` | Near the boundary, a 2-pixel elbow change can erase 10 seconds of progress while the box remains green. |
| Required joints can be visible while geometry size is rejected. | Same tracker, frame-height size checks | A person can move backward to fit the frame but become too small for the exercise calculations. |
| Green box means visibility/framing, not active counting. | `BodyTracker.ready` and `drawBody()` | Green is misleading when the exercise timer is paused or restarting. |
| Raw cue changes are published roughly every 150 ms. | `WorkoutScreen.jsx`, frame loop | HOLD/READY/POSITION changes cause rapidly alternating notes. |

Earlier diagnostic runs reproduced the false person-change event with stationary joint coordinates and only hip confidence changed. A separate run reproduced the green-box progress reset and green-box size rejection. These establish application defects; they do not establish the exact detector behavior or camera geometry during every reported real workout.

## 3. Shared exercise-joint definition

### New: `web/src/features/exercises/core/exercise-landmarks.js`

Export `crossoverLandmarks(arm)` and selected-joint validity helpers. Validate arm explicitly. Return immutable indexes, torso anchors, and drawing connections.

| Role | Left-arm session | Right-arm session |
| --- | --- | --- |
| Left/right shoulders | `11`, `12` | `11`, `12` |
| Left/right hips | `23`, `24` | `23`, `24` |
| Selected elbow | `13` | `14` |
| Selected wrist | `15` | `16` |

Connections: shoulders `11–12`, torso sides `11–23` / `12–24`, hips `23–24`, selected shoulder–elbow, selected elbow–wrist. Define this topology once. There must be no connections to the head, unselected forearm, knees, ankles, or feet.

Required measurement set: all six selected joints. Drawing can use the valid subset. Person continuity uses shoulders/hips only, never the moving elbow/wrist or the drawing rectangle.

Keep `.4` visibility and finite/in-frame checks for the selected measurement joints. An unrelated joint with low confidence, missing values, or non-finite coordinates must not affect selected-joint readiness, skeleton acceptance, or person continuity.

Retain original MediaPipe indexes and, where existing consumers expect them, the 33-slot outer array. Do not compact six points into positions `0–5`. Nonselected slots can be ignored/masked in display snapshots without changing the raw detector result or anatomical indexing.

Use this definition in `BodyTracker`, `SkeletonOverlay`, `CrossoverTracker`, and `WorkoutScreen`. Do not maintain four different selected-joint lists.

## 4. Framing and readiness

### Modify: `web/src/features/exercises/core/body-tracking.js`

For crossover, derive required visibility from the shared six-joint definition. Remove all-landmark bounds from its readiness and continuity decisions.

Default presentation: remove the moving green/yellow body rectangle from the integrated workout. Show a fixed dashed exercise guide and the six-joint skeleton instead. Explain setup as “Show both shoulders, both hips, and your selected elbow and wrist.” Head, feet, and knees need not appear.

If retaining internal bounds for diagnostics, calculate them from the selected set only. A drawing bound is never identity or exercise-form evidence. No padded rectangle extending past an image edge should reject otherwise valid in-frame required joints.

Keep separate, truthful states:

- `landmarksVisible`: all six current raw joints are valid.
- `framingStatus`: required region is visible / a specific required joint is missing.
- `measurementStatus`: active / paused, supplied by the exercise tracker.

Do not label visibility as correct form. A live “Holding” or “Resting” status means time is actually accumulating; a paused timer must show “Hold paused” or “Rest paused,” even when all joints are visible.

Preserve separate hard handling of multiple people. A single pose with insufficient torso anchors is uncertain, not automatically a different person.

The fixed guide is a positioning aid, not an inference crop. Preserve current video/canvas alignment and mirroring. Review how much of the frame the user's shoulder-to-hip region occupies instead of requiring a full-body silhouette.

## 5. Person continuity without box-center resets

### New: `web/src/features/exercises/core/person-continuity.js`

Provide a small `PersonContinuity` helper owned by `BodyTracker`. Its input is the current raw pose, valid torso anchors, monotonic timestamp, and raw person count. Output distinguishes `same`, `uncertain`, and `discontinuity` with a reason.

Algorithm:

1. Compare coordinates of the same anatomical anchor indexes that are valid in both observations. Adding hips to an observation must not change the reference center used to compare shoulders.
2. Require at least two geometrically distinct common torso anchors with adequate separation. Prefer both shoulders; a shoulder/hip pair is usable when its scale is known. If evidence is insufficient, return uncertain and pause measurement rather than inventing a person change.
3. Normalize movement by a retained, reliably measured torso length, or shoulder span when torso length is unavailable. Do not normalize by the changing bounding-box height.
4. Follow ordinary compatible motion with a slowly updated reference. Missing anchors do not overwrite the retained anchor with zero and do not change its scale.
5. Initial engineering discontinuity candidates: robust common-anchor displacement above `.75` torso lengths, or `1.5` shoulder spans when using that fallback; a scale change over a factor of `1.8` is also a candidate. These are tuning values, not identity guarantees.
6. On a candidate, pause measurement immediately. Require another compatible-to-candidate fresh observation spanning at least `100 ms` before confirming a discontinuity. Retain the previous reference while deciding; do not compare each candidate only to the preceding candidate and accidentally erase the event.
7. If observations return to the previous compatible reference before confirmation, cancel the candidate without discarding accumulated hold time within the grace budget.
8. After more than `800 ms` without sufficient continuity evidence, abandon unfinished measurement context and require fresh setup. This is a tracking gap, not proof of a different identity.
9. Multiple people suspend counting and invalidate ambiguous in-flight context immediately. Do not silently select one person from several detections.

Confidence-only changes with identical common-anchor coordinates must always remain compatible. The helper is conservative motion continuity, not face recognition or reliable identity tracking. A person replacement that visually matches the prior pose cannot be ruled out by these landmarks alone.

Extend `BodyTracker` output with continuity status/reason. Keep `subjectChanged` true only for a confirmed discontinuity. Once confirmed, emit the reset once and establish a new reference; do not reset every frame of the new stable pose.

Update `countingBodies()` in `web/src/features/exercises/core/session.js` additively to suppress measurement during uncertain continuity as well as confirmed discontinuity. Preserve defaults for callers and preserve `summarizeReps()`. Cached/smoothed visual points never enter this raw measurement path.

## 6. Relevant-joint skeleton continuity

### Modify: `web/src/features/exercises/core/skeleton-overlay.js`

Adapt the existing helper to accept the shared selected indexes/connections for the session.

- Inspect only selected tuples. Remove the whole-array `points.every(...)` finite-coordinate requirement.
- Accept a drawable selected subset with a visible torso anchor and at least one selected connection. Drawing fewer selected joints must not claim that all six are visible for measurement.
- Keep the existing bounded visual grace: 200 ms hold, 200 ms fade, 400 ms maximum age; retain the 60 ms smoothing time constant as an initial rendering setting.
- Timestamp freshness from unique newly accepted observations. Neither redraw nor a missing result extends a cached joint's lifetime.
- Apply age independently to retained selected joints if a fresh shoulder-only observation would otherwise keep an absent hip/elbow frozen indefinitely. Fade/expire each stale segment from its endpoints' actual ages; no line to an expired endpoint.
- Keep direct re-anchoring after gaps and light smoothing for consecutive live compatible points. Do not interpolate across a confirmed discontinuity.
- Clear for multiple people, confirmed discontinuity, expired observation context, dimensions/session changes, or camera stop/error. An uncertainty candidate alone may retain the bounded visual snapshot while measurement is paused.
- Keep overlay positions/confidence strictly separate from measured pose data.

Update `drawBody()` to draw only shared selected connections and points. Apply fading only to the skeleton, preserving canvas save/restore and the fixed guide. Explicit empty overlay must not fall back to raw full-body points.

## 7. Hold progress and measurement state

### Modify: `web/src/features/exercises/core/crossover-tracker.js`

Replace the single `if (!pose) clear pending` flow with explicit setup, holding, temporary pause, released, and locked-rest behavior. Keep elapsed valid time separate from issue duration, interruption duration, and note display duration.

### 7.1 Proposed named settings

### New: `web/src/features/exercises/core/tracking-policy.js`

Centralize measurement/feedback settings. Keep selected indexes in `exercise-landmarks.js` and existing rendering fade settings in the overlay helper.

| Setting | Value | Purpose |
| --- | --- | --- |
| Hold entry crossing | `.35` | Current start threshold, retained. |
| Hold retention crossing | `.30` | Proposed valid-hold lower boundary once holding; reduces immediate boundary loss. |
| Definite release crossing | `< .18` | Existing distinct release boundary. |
| Raised-arm entry | `< .50 * torso` | Current entry, retained. |
| Raised-arm retention | `<= .55 * torso` | Proposed clear separation from entry. |
| Release confirmation | `300 ms` | Brief continuous definite release before abandoning hold/resetting released rest. |
| Temporary measurement grace | `800 ms` | Preserve compatible progress during unknown/ambiguous observations without adding time. |
| Posture correction confirmation | `2000 ms` | User-agreed same-issue duration before a correction is eligible. |
| Ordinary note visibility | `3000 ms` | Minimum ordinary note display duration. |
| Confirmed-issue recovery | `750 ms` | Stable clear observations to clear a displayed correction. |

Retention/release timings are engineering proposals requiring human camera review. They are independent from the 2-second correction rule and are not changes to clinical dose.

### 7.2 Holding transitions

- Enter HOLD only when all six measured joints, usable geometry, continuity, and existing entry conditions are valid.
- While holding, crossing `>= .30` with raised arm within `.55 * torso` and otherwise valid geometry remains a valid observed hold. Preserve existing per-hold score metrics; new tolerance does not award a better score.
- Between definite release and retention (`.18 <= crossing < .30`), pause accumulation and retain elapsed time for up to 800 ms. This is ambiguous measurement, not a completed release.
- Missing required joints, suspect continuity, unusable geometry, or excessive torso displacement also pause immediately. The first recovered valid sample contributes zero elapsed time.
- A definite release begins a 300 ms release-confirmation streak; its time never counts as holding. If it persists, discard the unfinished hold. If it clears first, resume compatible hold context within the interruption budget.
- Release streaks require fresh valid observations; missing frames cannot complete a release. Reset the streak if the definite-release condition clears. No accumulation across separate releases.
- A temporary interruption beyond 800 ms discards unfinished progress once, preserves completed history, and requires a fresh start. Keep an explicit reset reason so a reviewer can tell why it restarted.
- Preserve original hold baseline across short compatible interruption; sustained reference change requires a new hold/baseline. Retain an issue-specific baseline while its correction is being confirmed so clearing the hold does not erase the pending issue.
- Maintain logical HOLD plus `measurementStatus: paused` during grace, keeping the remaining valid-time countdown visible instead of showing zero or a dash immediately.

### 7.3 Observed time and rest lock

Accumulate only intervals bounded by consecutive valid, eligible observations from the same compatible session. Clear `validLast` on each invalid/pause transition. Never add missing, ambiguous, release-confirmation, camera-stall, or recovery intervals. A recovered sample starts continuity; it does not add the gap.

Complete the hold at 30 observed seconds. Record/scoring behavior and score categories remain unchanged. Emit immediate release/rest guidance whether the attempt qualifies as a counted hold or not.

Preserve the completed-hold lock until 30 observed released-rest seconds complete or the user explicitly resets the session. Definite stretch re-entry during rest starts the same 300 ms confirmation before resetting rest progress; pause immediately while deciding. Ambiguous/unknown release pauses rest for up to 800 ms, then resets accumulated rest continuity, retaining the lock. Do not give rest credit while the release is unknown.

Camera/person discontinuity discards incompatible in-flight measurement immediately. It must not unlock or double-count an already completed hold, and it must not transfer accumulated rest time to a different person.

### 7.4 Fix the distance/framing mismatch

Remove the hard assumption that shoulder width must exceed `.08 * frameHeight` even when required joints are confidently visible. Keep dimensionless exercise geometry and small pixel floors that prevent division by near-zero segments.

Proposed initial floors using `shortSide = min(frameWidth, frameHeight)`:

- Shoulder width: `max(12 px, .02 * shortSide)`.
- Torso length: `max(24 px, .04 * shortSide)`.
- Selected upper arm: `max(8 px, .015 * shortSide)`.

Keep the existing front-view shoulder/torso ratio `.3` as a view-proxy boundary initially, with recovery at `.33` once that issue is active. Keep the existing `.65` torso-drift rejection, with `.585` clear boundary once active. These conditions pause before they discard progress; corrections wait for their own confirmation.

These floors are provisional numerical-quality guards, not evidence that any distant image is adequate. Review at shoulder-to-hip framing and practical working distances. If confidence or pixel quality remains insufficient, give a stable specific “Move slightly closer” reason rather than requiring the feet in frame. Do not alter score formulas or force greater range for a score.

## 8. Stable notes and distance-readable workout status

### New: `web/src/features/exercises/core/coach-feedback.js`

Provide a small session-local `CoachFeedbackController`. Track semantic note key, current candidate issue/time, current displayed note/time, and recovery. The tracker owns measurement/hold state; the controller owns note presentation.

Inputs are structured descriptors (`key`, `kind`, `text`, `issueKey`, current issue state, event ID when needed), not string comparisons.

- A specific posture/visibility correction requires 2 continuous observed seconds of the same issue.
- An unconfirmed issue clears immediately when absent; unknown observations break posture/recovery continuity. Repeated missing-required-joint detector results can confirm a separate visibility condition; a frozen video alone cannot.
- An ordinary note stays visible at least 3 seconds. A correction appears only when both issue confirmation and current-note age permit it, and only if still relevant.
- Confirm only once; do not add another 2-second delay in a second layer.
- Repeated semantic keys do not restart note age; countdown numbers are separate metrics.
- No stale sentence queue. When several faults remain active, hold one correction in deterministic order: observation/continuity, usable framing, torso stability, arm position.
- After a confirmed correction, require 750 ms consistently clear observations before routine coaching resumes, respecting ordinary note duration. Valid measurements need not wait for text recovery.
- Camera/model failure, multiple people, explicit session actions, and essential hold-complete/release/rest transitions bypass ordinary note timing.
- Do not delay the immediate `Hold paused` state or hide a measurement reset because its detailed correction is not yet eligible for display.

### Modify: `web/src/features/exercises/WorkoutScreen.jsx` and `web/src/App.css`

Add an exercise-focused readout beside/above the camera at desktop widths and before secondary controls on narrow screens:

- Large current status: Ready / Holding / Hold paused / Resting / Rest paused / Complete.
- Large remaining observed-time countdown, frozen while paused.
- One stable primary instruction and a concise pause reason when applicable.
- Secondary details and history remain available without competing for emphasis.

Initial CSS targets: instruction `clamp(24px, 2.5vw, 36px)`, status at least 24 px, timer `clamp(40px, 5vw, 64px)`, comfortable line height, strong contrast. Human review from the actual exercise distance decides readability; font sizes alone cannot establish it.

Keep a clear text distinction between “Joints visible” and “Holding — counting.” Do not rely on green/yellow as the only signal. Preserve the six-joint skeleton, fixed guide, mirroring, focus, zoom/reflow, and Back controls.

Use polite atomic announcements for stable primary guidance; do not announce every timer decimal or frame. No voice/TTS feature is assumed or added by this plan.

## 9. Frame-loop and lifecycle contract

`WorkoutScreen.jsx` constructs one arm-specific landmark definition and passes it consistently to body tracking, overlay, and exercise tracking.

For each fresh frame: raw model output, selected raw validation/continuity, eligible raw measurement update, then independent selected overlay drawing and note arbitration. Advance timing logic before the existing 150 ms UI throttle. Never feed cached display coordinates into exercise calculations.

Extend tracker results additively with `measurementStatus`, `pauseReason`, `lastResetReason`/reset event ID, and a semantic note descriptor. Preserve `phase`, `cue`, `depth`, `progress`, `rep`, `points`, `view`, and `side`. Reset reasons should distinguish lost joints, unusable scale/view, ambiguous position timeout, confirmed release, torso reposition, camera gap, and person discontinuity. Retain only the latest reason/event locally for diagnosis; no patient footage or remote telemetry is required.

Handle no-new-video, `readyState < 2`, invalid timestamps, and frozen camera through explicit measurement-pause entry. Do not synthesize detector observations or let wall time advance hold/rest, issue confirmation, or recovery. Continue aging the rendering-only cache.

Clear all selected display/continuity/note/session state on reset, finish, arm/camera session change, stop/error, and unmount. Stop capture before explicit Back; retain generation guards and idempotent unmount cleanup for browser navigation and late asynchronous streams/models. Keep the existing `onBack` declaration and assessment navigation owner.

## 10. Exact file manifest

| File | Action | Responsibility |
| --- | --- | --- |
| `web/src/features/exercises/core/exercise-landmarks.js` | Add | Shared six-joint indexes, drawing edges, anchor roles, selected validity. |
| `web/src/features/exercises/core/person-continuity.js` | Add | Common-anchor continuity independent of drawing bounds. |
| `web/src/features/exercises/core/tracking-policy.js` | Add | Named hold/pause/release/feedback and provisional geometry settings. |
| `web/src/features/exercises/core/coach-feedback.js` | Add | Stable semantic note arbitration and display lifecycle. |
| `web/src/features/exercises/core/body-tracking.js` | Modify | Selected visibility, continuity integration, stable guide, focused renderer. |
| `web/src/features/exercises/core/skeleton-overlay.js` | Modify existing implementation | Selected-joint acceptance, bounded per-joint aging, no unrelated whole-array gate. |
| `web/src/features/exercises/core/crossover-tracker.js` | Modify | Explicit hold/pause/release/rest, selected validation, geometry guard, observed time, reset reasons. |
| `web/src/features/exercises/core/session.js` | Modify narrowly | Add continuity-uncertain measurement suppression; retain summaries. |
| `web/src/features/exercises/WorkoutScreen.jsx` | Modify | Shared session contract, raw/display separation, stable notes, large readout, cleanup. |
| `web/src/App.css` | Modify scoped workout rules | Distance-readable state/instruction/countdown, responsive layout. |
| `web/README.md` | Modify | Explain selected joints, guide/status meanings, pause/resume, real integration and tuning. |
| `plans/web/focused-crossover-tracking/plan.md` | Add | This coordinated specification. |
| `plans/web/focused-crossover-tracking/todo.md` | Add | Ordered task and human-review checklist. |
| `plans/web/focused-crossover-tracking/human-review.md` | Add during handoff | Actual observations, tuning, unresolved issues, reviewer disposition. |

Preserve `web/src/App.tsx`, `web/src/features/exercises/WorkoutScreen.d.ts`, assessment navigation/entry files, `geometry.js`, `rep-quality.js`, dependencies, backend/mobile, clinical datasets, standalone posture code, and deployment configuration. Changes to generated assets occur only through the normal build process, never by hand. Do not erase existing unrelated edits or prior review records.

## 11. Ordered tasks and checkpoints

1. Define selected joints and named policy; connect selected measurement validation.
2. Replace box-based continuity and align raw counting suppression.
3. Adapt the existing skeleton cache/renderer and shared screen connections.
4. Implement observed hold/pause/release/rest resilience and distance guards.
5. Stabilize semantic notes and publish truthful measurement/reset state.
6. Build the large exercise readout and finish lifecycle handling.
7. Document and perform source/compilation checks; hand off for camera review.

Keep each task to a small coordinated slice; see `todo.md` for exact files, dependencies, acceptance criteria, and review steps. Checkpoints follow tasks 3 and 6. Do not declare camera acceptance from source or compilation alone.

## 12. Human review and handoff

Run from `web/`:

```sh
bun run dev
```

Use the URL printed by Vite and the current backend/API setup. Follow SLAP `4860`, the crossover video, and Continue. Review both anatomical arms, shoulder-to-hip framing, and the actual distance needed to exercise comfortably. Do not use the standalone coach to approve this implementation.

Human observations:

1. Only the selected six joints/connections draw. Keep feet/knees/head out of frame; their absence does not affect readiness, skeleton, or progress.
2. Change confidence/visibility of unrelated landmarks; confirm no false person change. Let hips briefly disappear/reappear while shoulders stay stable; pause as needed without treating their return as a new person.
3. Briefly occlude a required joint; no timer credit is added, and compatible progress resumes within the 800 ms budget. Longer loss restarts with an honest reason.
4. Work near hold entry: reproduce a tiny elbow shift after 10 seconds. The hold must remain valid within retention, or pause in ambiguity, rather than instantly return to zero.
5. Deliberately release; a sustained 300 ms release ends the unfinished hold. Separate stretches cannot be combined into one hold.
6. Complete 30 observed seconds and 30 observed released-rest seconds. No duplicate hold, skipped rest, or carried-over unobserved time.
7. Stand at reasonable near/far distances; neither full-body visibility nor padded guide bounds force contradictory setup. Unusable image quality gets a stable specific reason.
8. Keep two people visible or enter from a clearly displaced location; counting suspends and incompatible context is discarded. Insufficient continuity evidence must not silently count.
9. Sustain a real issue beyond 2 seconds and briefly clear another before 2 seconds. Confirm only the sustained issue is eligible, ordinary notes last 3 seconds, stale corrections never replay, and release/rest transitions remain immediate.
10. Read status/countdown/instruction from workout distance without approaching the screen. Check narrow/desktop views (390/1440 CSS px), browser zoom, keyboard access, and polite announcements.
11. Freeze/background camera delivery; no elapsed hold/rest/issue/recovery is inferred from wall time. Overlay expires within its separate rendering budget.
12. Reset, finish, switch arm/camera, Back to video, and browser Back/Forward during initialization and active holding; camera/resources stop and new sessions have no old notes/skeleton/progress.

From `web/`, source quality/compilation:

```sh
bun run lint
bun run build
```

Use `bun run preview` if reviewing built output with the project's existing API setup. No second coach service or publication is required.

Create `plans/web/focused-crossover-tracking/human-review.md` at handoff. Record browser/device, viewport, arm, practical exercise distance, lighting/framing, observed pause/reset reason, timing/threshold tuning, readability, lifecycle outcome, reviewer/date, and approved/needs-adjustment/not-reviewed status. Retain uncertain findings as uncertain; do not claim clinical accuracy or reliable person recognition from these observations.

Completion: one selected-joint contract across the active app; no unrelated-joint resets; compatible brief uncertainty preserves progress without counting invalid time; explicit release/rest semantics; stable readable coaching; source/compilation checks complete; human review dispositions recorded honestly. Implementation remains pending after this plan.
