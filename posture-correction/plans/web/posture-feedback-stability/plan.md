# Implementation plan: stable coaching in the directly integrated web workout

Status: planning only. Revised on 2026-12-08 after tracing the current direct integration. Product code has not been changed for this work.

## 1. Objective and confirmed scope

Make the existing Crossover Arm Stretch coach patient enough for a person to read instructions and adjust position without notes oscillating after minor movements or brief detection errors.

Agreed behavior:

- The same observable posture issue must persist for **2 continuous seconds** before its correction becomes eligible for display.
- If the issue clears sooner, cancel its pending correction. Separate bouts and separate issues do not accumulate time together.
- Keep an ordinary coach note visible for **at least 3 seconds**, with the operational and action-transition exceptions specified below.
- Keep measurements accurate while feedback is stabilized. Delayed text must never add unobserved hold/rest time.
- Use human review for behavior approval. This document specifies implementation, source inspection, compilation, and camera review only.

The current integrated exercise is **Crossover Arm Stretch, with left/right arm selection**. The earlier plan incorrectly targeted the separate standalone coach and all nine of its exercises. Those targets are removed from this work.

All source paths below are relative to `/home/fawad/projects/orthosight`, not to the standalone posture-correction directory. The two existing planning documents retain their locations for continuity; their location does not define the product implementation target.

## 2. Verified runtime path

The current application is Vite/React, despite the root overview's older Next.js description.

1. `web/src/features/assessment/ResultStep.tsx` passes the crossover play action to `ExerciseList.tsx` on the SLAP result.
2. `web/src/features/assessment/ExerciseList.tsx` wires the Crossover Arm Stretch play action.
3. `web/src/App.tsx` loads the exercise video and exposes Continue when the video is ready.
4. At SLAP node `4860`, with presentation `workout` and a ready video, `web/src/App.tsx` directly renders `<WorkoutScreen onBack={back} />`.
5. The implementation is **`web/src/features/exercises/WorkoutScreen.jsx`**. `WorkoutScreen.d.ts` supplies its TypeScript-facing declaration; there is no current `WorkoutScreen.tsx` implementation.
6. `WorkoutScreen.jsx` directly imports `CrossoverTracker`, `BodyTracker`, geometry helpers, and session helpers from its local `core/` directory.
7. `WorkoutScreen.jsx` constructs `new CrossoverTracker({ arm })` and runs MediaPipe in the same React application.
8. `web/src/features/assessment/useAssessmentNavigation.ts` owns assessment/video/workout navigation. Leaving the workout unmounts its component and invokes its camera/model cleanup.

There is no iframe in this runtime path. No frame messaging, embedded-mode handshake, standalone coach URL, second coach server, coach proxy, or separate posture service is needed.

The web-owned modules are ordinary files, not symbolic links to the standalone coach. Changes to `posture-correction/website/src` will not fix the integrated screen. Existing historical integration documents under `plans/web/slap-posture-coach` explicitly mark their earlier architecture as superseded; they must not be used as the current implementation manifest.

## 3. Current causes in the active files

| Active file | Current behavior | Effect |
| --- | --- | --- |
| `web/src/features/exercises/WorkoutScreen.jsx` | The frame loop copies `tracking.cue` into the snapshot roughly every 150 ms. | There is no independent policy for how long a person sees a note. |
| `web/src/features/exercises/core/crossover-tracker.js` | Missing/invalid geometry immediately returns a positioning cue. | A brief visibility or posture fluctuation immediately replaces exercise guidance. |
| `web/src/features/exercises/core/crossover-tracker.js` | `if (!pose)` immediately clears `pending`. | One frame below the hold-entry condition can discard an accumulated hold. |
| `web/src/features/exercises/core/crossover-tracker.js` | Crossing entry is `.35`, release is `.18`, but the gap is not used to retain an active hold. | The existing thresholds do not provide the expected hold-state hysteresis. |
| `web/src/features/exercises/core/crossover-tracker.js` | Small/side-on geometry and torso drift can clear the hold immediately. | Invalid observations, note presentation, and hold abandonment are coupled. |
| `web/src/features/exercises/core/body-tracking.js` | Ordinary camera messages use a 300 ms delay; missing-person messages update immediately; recovery uses string matching. | The camera status is another source of rapidly changing instructions. |
| `web/src/features/exercises/WorkoutScreen.jsx` | Frozen video changes body text after 800 ms but does not publish an explicit measurement status. | The last hold instruction/progress can appear active while measurement has stopped. |

Crossover has a per-hold shoulder/hip baseline, not the separate initial calibration used by other standalone trackers. This plan preserves compatible hold context; it does not introduce an unnecessary calibration stage.

## 4. Timing and display contract

### 4.1 One policy file

Add `web/src/features/exercises/core/feedback-policy.js` with these named settings:

| Constant | Value | Purpose |
| --- | --- | --- |
| `POSTURE_CONFIRM_MS` | `2000` | Continuous confirmation before a specific posture/positioning correction is eligible. |
| `NOTE_MIN_VISIBLE_MS` | `3000` | Minimum visible duration for ordinary notes. |
| `RECOVERY_CONFIRM_MS` | `750` | Continuously clear observations before clearing a confirmed issue. |
| `TRACKING_CONTEXT_GRACE_MS` | `800` | Maximum interruption during which compatible unfinished hold context may be retained without advancing time. |
| `BODY_STATUS_CONFIRM_MS` | `2000` | Confirmation for ordinary framing corrections. |
| `MAX_OBSERVATION_GAP_MS` | `800` | Longer gaps break observation continuity. |
| `RAISED_ARM_RELEASE_RATIO` | `.55` | Proposed release boundary while holding; initial raised-arm entry remains `.5` of torso length. |

The user-fixed posture confirmation is 2000 ms. Recovery and the raised-arm release margin are proposed engineering defaults for human camera review. The 800 ms context grace retains the existing interruption budget; it is not a substitute for the 2-second feedback rule.

Use monotonic `performance.now()`. The shared helpers take milliseconds. `CrossoverTracker.update()` retains its seconds-based input and converts only at the helper boundary with `time * 1000`.

### 4.2 Combining 2-second confirmation and 3-second readability

- Start confirmation on the first fresh observation of an issue.
- Confirm only when the same issue remains observable and active for at least 2000 ms.
- Show the confirmed correction when the current ordinary note is at least 3000 ms old.
- If the note is already old enough, show the correction on the first processed frame at or after the 2-second threshold.
- If the issue clears while waiting for the note's minimum duration, remove the candidate. Do not show an obsolete correction later.
- Repeated identical semantic notes do not restart the visible-since timestamp.
- Independent issue clocks prevent a missing-wrist issue from inheriting time from a torso-position issue.
- For a confirmed issue, clear only after 750 ms beyond its recovery boundary. A renewed violation cancels recovery.
- An unconfirmed issue that clears is canceled immediately; the 750 ms recovery rule applies to confirmed issues.

Example: a fresh ordinary note appears at session time 10 s; an issue starts at 10.2 s. It confirms at 12.2 s and can display at 13 s, provided it remains active. An issue that begins while the current note is already old enough can display after its own 2 seconds.

### 4.3 Message ownership and priority

Use structured metadata, never text matching, to classify feedback:

| Kind | Timing |
| --- | --- |
| `setup` | Show a neutral initial instruction immediately. Subsequent ordinary setup wording respects note readability. A specific corrective setup issue requires confirmation. |
| `instruction` | Ordinary ready/holding guidance respects the 3-second duration. |
| `correction` | Requires 2-second confirmation and current-note minimum duration. |
| `result` | Record attempt/history immediately. Show only the latest relevant result when ordinary note timing permits. |
| `transition` | Immediately show completed-hold/release/rest instructions so the patient does not continue a finished hold. |
| `operational` | Camera/model failure, multiple people, camera pause, or subject discontinuity can immediately interrupt an ordinary note. |
| `session` | Explicit reset, finish, and session start clear prior display state immediately. |

Operational messages have highest priority, followed by essential action transitions, confirmed corrections, latest relevant result, and routine guidance. A result must not replace the release/rest instruction. Prefer combining the result and current action if needed, rather than postponing the action.

Keep the currently displayed correction while its condition remains confirmed, rather than rotating among simultaneous faults. When it clears, choose the highest-priority currently confirmed issue in deterministic order: observation/visibility, framing/usable geometry, torso displacement, then stretch setup/arm position.

Do not delay live phase, hold/rest countdown, progress, total holds, or button eligibility to match text timing. Show a separate concise `Measurement paused` status immediately whenever measurements cannot continue. A delayed ordinary note is never permission to advance the timer.

### 4.4 No stale queue

- Store the displayed note and current candidates, not a queue of delayed sentences.
- Revalidate correction candidates before display.
- Use stable keys such as `crossover:selected-landmarks`, `crossover:front-view`, `crossover:torso-steady`, `crossover:ready`, `crossover:hold`, and `crossover:rest`.
- Keep numeric countdowns in `depth` and `progress`. They must not create new note identities.
- Identify attempt-result events with a session-local attempt sequence, not the counted-hold number. Rejected attempts can share the same counted-hold number.
- Expire pending results when the action context becomes incompatible or a newer result arrives. Completed history remains intact.
- Session start/reset/finish, arm changes, camera restart, Back, browser navigation, and unmount clear all obsolete feedback state.

## 5. Observation and hold-state contract

### 5.1 Pause measurement immediately

Raw required-landmark validation remains authoritative: both shoulders, both hips, and the selected elbow/wrist must be valid at the existing `.4` confidence threshold.

Unknown observations are neither corrected posture nor confirmed bad posture. They cancel unconfirmed posture and recovery streaks. Repeated detector results that specifically show missing required landmarks can independently confirm a visibility issue after 2 seconds.

For missing landmarks or unusable geometry:

1. Stop hold/rest accumulation on the first invalid observation.
2. Set `validLast` false, or the replacement observed-time marker, immediately.
3. Preserve compatible unfinished hold context for no more than 800 ms.
4. First recovered observation contributes zero elapsed time.
5. Resume accumulation only after compatible valid observations establish continuity again.
6. Discard the unfinished hold after an interruption longer than 800 ms. Preserve completed history and the post-hold rest lock.
7. Keep issue/observation timing separate from the discarded hold. Clearing `pending` must not continually erase a correction's confirmation clock.

A frozen video or `readyState < 2` must mark measurements paused even when no fresh model result is available. Wall time without observations must not confirm posture, recovery, holding, or resting. Keep the existing 800 ms stale-frame camera notice; do not start a second detection loop.

### 5.2 Real hold hysteresis

Retain current hold-entry conditions:

- `crossing >= .35`.
- `abs(elbowY - shoulderY) < torsoLength * .5`.

While already holding:

- A valid pose satisfying the entry conditions accumulates observed hold time.
- The crossing band `.18 <= crossing < .35` retains hold context but pauses time. If it remains invalid beyond 800 ms, discard the unfinished hold.
- The raised-arm band `.5 <= abs(elbowY - shoulderY) / torsoLength <= .55` similarly pauses time while retaining short-lived context.
- A definite release, `crossing < .18` or raised-arm displacement `> .55 * torsoLength`, ends the unfinished hold immediately. Do not join two deliberate stretches into a single 30-second hold merely because the release lasted under 2 seconds.
- Ending measurement is separate from displaying a correction. An ordinary setup/correction note still follows its presentation rules.

During rest, retain the existing release requirement and 30 observed seconds. Use the same entry/release gap to avoid erasing rest progress from one ambiguous boundary sample: ambiguous geometry pauses rest within the grace period; definite re-entry into the stretch resets rest. Longer unobservable release intervals reset rest continuity and accumulated rest as needed. Missing observations never satisfy release.

### 5.3 Posture recovery margins

Keep existing invalid-geometry entry thresholds and score formulas. Add named, explicit clear boundaries for already-active issues:

| Condition | Current issue boundary retained | Proposed clear boundary |
| --- | --- | --- |
| Shoulder width too small | `< .08 * frameHeight` | `>= .088 * frameHeight` |
| Torso too small | `< .08 * frameHeight` | `>= .088 * frameHeight` |
| Upper arm too small | `< .04 * frameHeight` | `>= .044 * frameHeight` |
| Insufficient front view | `shoulderWidth / torsoLength < .3` | `>= .33` |
| Torso displacement during a hold | `drift > .65` | `<= .585`, relative to the retained issue baseline |

The clear margins apply to state recovery, not scoring or prescribed movement range. A valid initial pose does not have to pass a prior issue's recovery margin before any issue has occurred.

A torso-displacement issue needs its original observation baseline retained independently while confirmation is pending, even if the unfinished hold expires after 800 ms. On a confirmed discontinuous reposition, abandon the old hold baseline once. Establish a fresh baseline only for a new valid hold after stable setup. Avoid a self-erasing issue loop where resetting `pending` makes the same drift immediately appear resolved.

Crossover does not estimate a clinical joint angle. Do not add confidence-threshold reductions, global smoothing increases, or a generic new calibration period to hide flicker.

### 5.4 Hard discontinuities and locked rest

Multiple people, a large `BodyTracker.subjectChanged` jump, invalid/nonmonotonic time continuity, explicit reset, or camera restart immediately prevent measurement and discard incompatible unfinished hold context. A body-box jump is a conservative discontinuity signal, not verified identity recognition.

A tracking interruption must not unlock a completed hold. Preserve `locked` until observed release/rest requirements complete or the user explicitly resets the session. Reset rest continuity when release is unknown. Subject discontinuity must not transfer elapsed rest from one person to another.

## 6. New helper files and contracts

### 6.1 `web/src/features/exercises/core/feedback-policy.js`

Export timing constants and the named crossover recovery/raised-arm margins. Keep the comments explicit about observation time versus display time. No dependencies or score-threshold changes.

### 6.2 `web/src/features/exercises/core/tracking-stability.js`

Provide a small `TrackingStability` helper with:

- `observe(issues, nowMs)` for valid observations and independent semantic issue clocks.
- `markUnknown(nowMs, reason)` for missing/unusable observations, broken continuity, and context-grace decisions.
- `reset(reason)` for explicit session/camera/person discontinuity.

Issue descriptors contain `key`, `violating`, `clear`, and `priority`. Distinguish pending confirmation, confirmed issue, recovery, and one-time context reset signals. Keep a confirmed issue alive across an ordinary hold-context clear; full session/discontinuity reset is a separate action.

Do not retain video frames or landmark history beyond the existing bounded smoothing/context needs. Do not add browser timers: the current frame loop supplies timestamps.

### 6.3 `web/src/features/exercises/core/coach-feedback.js`

Provide `CoachFeedbackController` with `update(note, nowMs)`, `interrupt(note, nowMs)`, and `reset(initialNote, nowMs)`.

A note descriptor includes `key`, `kind`, `text`, `issueKey`, `confirmed`, and `eventId` as applicable. Use explicit JSDoc descriptions for the JavaScript contract, consistent with the current JSX/JS feature. No TypeScript `any` is permitted if a declaration is needed later.

Example:

```js
{
  key: 'crossover:torso-steady',
  kind: 'correction',
  text: 'Keep your torso steady',
  issueKey: 'torso-displacement',
  confirmed: true,
  eventId: null,
}
```

The tracking helper confirms the issue once. The display controller checks confirmation and note age; it must not add another 2-second delay.

### 6.4 Extend tracker output additively

Keep existing `phase`, `cue`, `depth`, `progress`, `view`, `rep`, `points`, and `side` meanings. Add:

- `note`: semantic descriptor.
- `measurementStatus`: `active` or `paused`.
- `pauseReason`: explicit stable code or `null`.

Keep `cue` available for current consumers, but render controller-selected text in the integrated workout. Preserve a truthful logical HOLD/REST phase with a paused status while temporarily retaining context, rather than restarting the phase from one invalid frame.

## 7. Exact file manifest

### New implementation files

1. `web/src/features/exercises/core/feedback-policy.js` — timing and resilience settings.
2. `web/src/features/exercises/core/tracking-stability.js` — observation continuity and issue confirmation/recovery.
3. `web/src/features/exercises/core/coach-feedback.js` — note duration, priority, current-candidate selection, and lifecycle reset.

### Modified implementation files

4. `web/src/features/exercises/core/crossover-tracker.js`
   - Update constructor, `resetTracking()`, `result()`, and `update()`.
   - Split full stability reset from clearing an unfinished hold/baseline.
   - Give visibility, usable size/view, torso displacement, and stretch setup stable issue keys.
   - Apply the observation, hysteresis, context-expiration, and locked-rest rules above.
   - Keep 30-second observed hold/rest durations, score formulas, category thresholds, both-arm support, and attempt history.
   - Emit a release/rest transition on hold completion even if its stability score prevents a counted rep.

5. `web/src/features/exercises/core/body-tracking.js`
   - Replace string inspection such as `message.includes(...)` with stable status codes.
   - Confirm ordinary clipped/outside/incomplete-landmark instructions for 2 seconds; clear confirmed instructions after stable recovery.
   - Keep raw `ready`, current required-joint validity, bounding-box drawing, and conservative subject discontinuity immediately available.
   - Keep delayed framing text separate from exercise measurement authorization.
   - Add a small guide re-entry margin: clear an active outside-guide issue only when the box is at least 1% of frame width/height inside the guide; clear clipping only when inside the actual frame by that margin. Enter at the existing boundaries. Human review may tune this margin.
   - Preserve unrelated exercise branches in this copied helper without expanding feature scope.

6. `web/src/features/exercises/WorkoutScreen.jsx`
   - Import the display controller and policy; instantiate controller state once per running session in `stateRef`.
   - In `loop()`, advance observation/feedback state for every fresh detection result before the existing 150 ms React-render throttle.
   - Render stabilized note text while phase/countdown/progress/history remain driven by current tracker state.
   - Add a concise measurement-status line near the coach note. Use polite atomic note announcements without announcing every countdown sample.
   - Process camera freezes and `readyState < 2` as measurement interruptions; do not let old progress appear to advance.
   - Preserve `countingBodies()` and reset tracker/controller state together on subject discontinuity.
   - Reset body message, `lastUiRef`, note candidates, and continuity on session start, reset, finish, arm change, and camera restart.
   - Keep Start session as the permission-triggering action. Camera selection remains disabled during initialization/active capture.
   - Keep generation guards around asynchronous camera/model initialization and dispose late streams/models after leaving.
   - Before invoking `onBack`, stop capture and clear feedback; retain unmount cleanup for browser Back/Forward and all other exits. Cleanup must tolerate repeated calls.
   - Preserve the existing `onBack` prop contract and assessment integration.

7. `web/src/App.css`
   - Add a small `.workout-measurement-status` style under existing `.workout-*` styles.
   - Keep readable wrapping, narrow-screen layout, visible focus, and current camera mirroring. Avoid a layout redesign or animated text workaround.

8. `web/README.md`
   - Update the existing SLAP posture coach section with note timing, immediate exceptions, observation-gap handling, hold/rest integrity, and the policy file location.
   - Describe direct in-app review through the SLAP/video/Continue flow.

### Planning and review files

9. `posture-correction/plans/web/posture-feedback-stability/plan.md` — this revised implementation specification.
10. `posture-correction/plans/web/posture-feedback-stability/todo.md` — ordered implementation and human review checklist.
11. `posture-correction/plans/web/posture-feedback-stability/human-review.md` — create during handoff to record actual review observations, not fabricated completed approval.

## 8. Integration anchors that stay unchanged

Inspect these to understand/review the flow; no implementation changes are currently required:

- `web/src/App.tsx`: retain direct `<WorkoutScreen onBack={back} />`, node `4860` gating, video-ready requirement, and cancellable video fetch.
- `web/src/features/exercises/WorkoutScreen.d.ts`: retain `onBack: () => void`; no prop change or component conversion is planned.
- `web/src/features/assessment/useAssessmentNavigation.ts`: retain the existing single assessment/video/workout history owner. Do not add a second router/history listener.
- `web/src/features/assessment/ResultStep.tsx` and `ExerciseList.tsx`: retain recommendation/video entry behavior.
- `web/src/features/exercises/core/session.js`: retain `countingBodies()` and `summarizeReps()` semantics.
- `web/src/features/exercises/core/geometry.js`: keep current smoothing and coordinate helpers.
- `web/src/features/exercises/core/rep-quality.js`: retain quality thresholds and category logic.
- `web/package.json`, `web/bun.lock`, `web/vite.config.ts`, and deployment configuration: no dependency, proxy, service, route, or build-system changes are needed.
- All source under `posture-correction/website/`, its generated assets, and its Python pipeline: reference-only and outside the implementation scope.
- Backend, mobile, clinical datasets, and other standalone exercises: outside the implementation scope.

If implementation discovers a necessary change to one of these anchors, document the specific cause and update this manifest before widening the change.

## 9. Implementation order and dependencies

1. **Shared policy/helpers:** add the three new core files. Source review confirms the two independent clocks and immediate exceptions.
2. **Tracker and screen path:** update crossover output/context handling and wire the controller into `WorkoutScreen.jsx`; add paused-status styling. This is one complete user path.
3. **Camera guidance and lifecycle:** stabilize body messages and complete camera-freeze/Back/unmount/arm-change reset handling.
4. **Hold/rest resilience:** finish explicit entry/retention/release hysteresis, interruption budgets, baseline ownership, and locked-rest continuity.
5. **Documentation and handoff:** update `web/README.md`, compile/lint the web app, and record human review coverage.

Task details, scoped files, acceptance criteria, and checkpoints are in `todo.md`. Keep implementation sequential where tracker and screen contracts depend on each other. No extra exercises are introduced or migrated.

## 10. Commands and direct-flow human review

Run the existing web application, not the standalone coach. From `web/`:

```sh
bun run dev
```

Use the URL printed by Vite (normally `http://localhost:5173`). Keep the existing backend/API configuration available for the assessment and video flow. The current Vite proxy uses `ORTHOSIGHT_BACKEND_URL` or its existing `http://127.0.0.1:8000` default; this work does not change that configuration.

Reach the current SLAP result (`4860`), open Crossover Arm Stretch, then Continue into the directly rendered workout. Do not invent a standalone route or use embedded query parameters as a substitute for reviewing the actual patient flow.

Source quality/compilation commands, from `web/`:

```sh
bun run lint
bun run build
```

For built-output review:

```sh
bun run preview
```

Use the preview URL printed by Vite and the project's existing API setup. No second coach service or port 5174/4174 is needed. Dependency installation, deployment, and publishing are not part of this planning pass.

### 10.1 Note timing and recovery

- Enter the frame gradually; initial guidance remains readable.
- Make small natural movements after setup; no isolated frame should restore an old correction.
- Hold one issue for less than 2 seconds, then clear it; no new correction appears.
- Sustain it past 2 seconds while the current note is already older than 3 seconds; correction appears on the next processed eligible frame.
- Start an issue immediately after a new ordinary note; it waits for both timing conditions and is canceled if cleared first.
- Alternate two short issues; their durations do not combine.
- Keep two issues active; the note remains on one current correction rather than cycling rapidly.
- Hover near entry/clear boundaries; recovery requires consistently clear posture.
- Confirm that counters/progress stay live and note announcements do not repeat for numeric countdown changes.

### 10.2 Hold/rest integrity, for both arms

- Begin a hold from the valid crossing/raised-arm entry condition.
- Briefly enter the ambiguous hysteresis band; hold time pauses and short-lived compatible context remains.
- Stay invalid longer than 800 ms; unfinished hold progress is discarded without deleting completed history.
- Perform a definite release; the unfinished hold ends immediately and cannot be combined with a later hold.
- Complete 30 observed seconds; release/rest guidance appears immediately regardless of ordinary note age.
- Remain released for 30 observed seconds of rest; confirm the next hold unlocks only after the actual requirements are met.
- Interrupt visibility during rest; no unknown time counts, and the completed hold's lock is preserved.
- Re-enter the stretch during rest; definite re-entry resets rest, while ambiguous boundary jitter pauses it according to the grace policy.
- Shift torso while holding; correction timing survives clearing the unfinished hold, and a fresh hold establishes a new baseline only after valid setup.

### 10.3 Tracking and direct integration lifecycle

- Briefly hide a selected required landmark; measurement pauses immediately without changing notes every frame.
- Leave the frame, show a second person, or make a large subject jump; incompatible in-flight context is discarded immediately.
- Pause video delivery or background the camera; no hold, rest, recovery, or correction confirms from unobserved wall time.
- Deny camera permission and interrupt model loading; existing clear error/retry behavior remains available.
- Finish, reset, change arm, or restart capture; no old note/timer leaks into the next session.
- Select Back to video during model loading and during an active hold; the camera indicator clears and late asynchronous resources are disposed.
- Use browser Back/Forward between result, video, and workout; assessment answers remain intact and returning to workout starts with fresh session state.
- View the integrated screen at narrow and desktop widths (for example 390 and 1440 CSS pixels); notes/status wrap without clipping and Back remains accessible.
- Observe network activity: model/WASM downloads are expected, but no webcam frames are uploaded.

### 10.4 Review record

Create `posture-correction/plans/web/posture-feedback-stability/human-review.md` during implementation handoff. Record:

- Browser/device, viewport, selected anatomical arm, lighting, and camera framing.
- Review observation, expected behavior, actual timing/reset behavior, and any changed tuning constants.
- Whether hold/rest time paused correctly and lifecycle cleanup worked.
- Reviewer, review date, and disposition: approved, needs adjustment, or not reviewed.

Do not claim unperformed hardware review or approval. Screen/source compilation can be complete while human camera review remains pending.

## 11. Risks and completion criteria

| Risk | Mitigation |
| --- | --- |
| Fixing the old standalone source leaves the actual app unchanged. | Work only on the verified web-owned runtime files in the manifest. |
| A text-only delay hides hold resets. | Update tracker context and display ownership together. |
| Two confirmation layers create a 4-second delay. | Confirm once in observation state; display controller checks note age only. |
| Clearing the unfinished hold erases a pending drift issue. | Retain issue baseline/timing separately from `pending`. |
| Holding onto a note hides required release/rest. | Essential action transitions bypass ordinary minimum duration. |
| Hysteresis joins separate stretches or awards invalid time. | Definite release ends the hold; ambiguous/unknown observations pause without accumulation. |
| A reset unlocks rest or transfers context to another person. | Preserve completed-hold lock while invalidating unobserved rest/person continuity. |
| Camera UI stays active after direct navigation. | Stop before explicit Back and retain idempotent unmount/generation cleanup. |
| Body overlay text becomes measurement permission. | Keep raw exercise eligibility separate from stabilized camera guidance. |

Completion requires: the active direct web screen uses the shared policy; posture corrections follow the agreed 2-second rule; ordinary notes respect 3 seconds; hold/rest integrity and lifecycle cleanup remain correct; web source quality/compilation checks complete; and human review dispositions are recorded accurately. No production deployment or clinical rule expansion is included.
