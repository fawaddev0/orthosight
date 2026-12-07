# Plan: prevent whole-skeleton dropouts in the integrated workout

Status: planning only. Created 2026-12-08. Implementation and real-camera review have not started.

## 1. Problem and scope

The entire drawn skeleton disappears and reappears mid-exercise while the person remains in the camera frame. This plan addresses visual continuity of the skeleton in the directly integrated web workout.

The user states that coach notes are acceptable for now. Do not implement the separate coach-note plan, change note timing/text, or change exercise counting/scoring as part of this work. The earlier coach-feedback planning documents remain unchanged.

Use the active web-owned implementation:

- `web/src/App.tsx` directly renders `WorkoutScreen` after SLAP result `4860`, the crossover video, and Continue.
- `web/src/features/exercises/WorkoutScreen.jsx` owns the webcam, MediaPipe call, animation loop, and canvas.
- `web/src/features/exercises/core/body-tracking.js` provides `BodyTracker` and `drawBody()`.

All paths below are relative to `/home/fawad/projects/orthosight`. The standalone application in `posture-correction/website/` is not the runtime target. No iframe or second coach service is involved.

Human review is the behavior-approval method, following the user's existing preference. This plan includes source inspection and compilation, without adding automated-check work for the behavior.

## 2. What source inspection establishes

### 2.1 One rejected detection can blank the whole skeleton

`BodyTracker.update()` returns `points: null` immediately when:

- There are zero detected people.
- There is more than one detected person.
- Fewer than four landmarks pass its existing finite-coordinate, in-frame, `.4` visibility check.
- None of shoulder/hip landmarks `11`, `12`, `23`, or `24` passes that check.

On the next fresh video frame, `WorkoutScreen.jsx` clears the canvas and calls `drawBody()`. That renderer draws a skeleton only when `body.points` is present. A one-frame empty/rejected result therefore removes the complete previous skeleton with no visual grace period.

Clearing and drawing synchronously is not itself proof of a browser painting a blank frame between the two calls. The confirmed source issue is that a null result leaves the cleared canvas without a replacement skeleton.

### 2.2 Body-box smoothing does not smooth the skeleton

`BodyTracker` smooths `this.box`, but returns raw pose points. `drawBody()` uses those points directly. The exercise tracker's separate smoothing does not stabilize the displayed skeleton.

### 2.3 Video pauses take a different path

The loop skips inference when the video timestamp has not changed and clears the canvas after 800 ms. The early `video.readyState < 2` branch also skips drawing. The overlay needs explicit aging during these paths; it must not remain frozen indefinitely or be refreshed by an unchanged video frame.

### 2.4 Evidence boundary

These are verified ways the current source can remove the whole skeleton. The user's specific camera sequence has not been reproduced here. Initial human diagnosis must distinguish an empty result, low-quality landmarks, multiple-person result, frozen video, and a genuine model/runtime failure. Do not claim a particular detector failure rate or hardware cause before observing it.

## 3. Intended behavior

1. Fresh reliable detections replace the displayed pose promptly.
2. A brief empty/weak detection result does not instantly remove an already tracked skeleton.
3. The last reliable pose is held only briefly, then fades and expires if reliable observations do not return.
4. If the user actually leaves the frame, the skeleton disappears after that short visual grace period.
5. Multiple people, a subject discontinuity, camera stop, reset, finish, or leaving the workout clears retained overlay state immediately.
6. Cached or smoothed display points are never supplied to posture assessment, hold/rest timing, readiness, subject selection, or scoring.
7. Existing coach notes and camera-status wording/timing remain owned by the current code. This work does not apply their separate proposed timing changes.

The 2-second confirmation discussed for coach notes does not apply to skeleton persistence. Holding a stale skeleton for 2 seconds would visibly detach it from a moving person.

## 4. Visual policy and initial tuning values

Keep the small policy beside its implementation in the new `skeleton-overlay.js`, rather than introducing a broad new configuration framework.

| Setting | Initial value | Purpose |
| --- | --- | --- |
| `POSE_HOLD_MS` | `200` | Keep the last reliable pose through a short detection dropout. |
| `POSE_FADE_MS` | `200` | Fade that retained pose after the hold interval. |
| `POSE_MAX_AGE_MS` | `400` | Absolute expiration of retained points, equal to hold plus fade. |
| `POSE_SMOOTHING_MS` | `60` | Time constant for light frame-rate-independent coordinate smoothing while fresh compatible observations continue. |
| Landmark drawing visibility | Existing `.4` | Keep the current threshold. Do not lower measurement/model thresholds to hide dropout. |

These are proposed rendering defaults for human camera tuning, not established clinical or detector settings.

Age is measured with monotonic `performance.now()` from the last newly accepted detection result, not from each redraw. Repeated missing results and animation frames must not refresh the expiration deadline.

Display states:

- **Live:** use the newest valid display pose, with light coordinate smoothing.
- **Held:** no usable new pose, age up to 200 ms; retain the last pose at its last coordinates.
- **Fading:** age over 200 ms and below 400 ms; reduce skeleton opacity to zero linearly.
- **Empty:** no accepted pose yet, age at least 400 ms, or an explicit hard reset; draw no skeleton.

Do not extrapolate body movement or invent joints during a missing interval. Do not add extra opacity animations on reacquisition. Draw the current accepted pose immediately when reliable tracking returns; only consecutive, compatible live observations use coordinate smoothing.

If real review shows unacceptable lag, reduce or disable coordinate smoothing first. Whole-pose grace/expiration is the primary fix; smoothing must not be treated as a substitute for it.

## 5. New display-only helper

### New file: `web/src/features/exercises/core/skeleton-overlay.js`

Introduce `SkeletonOverlay` with a deliberately small interface:

- `observe(body, nowMs, { frameId, width, height, bodyCount, subjectChanged })` processes one fresh detector result.
- `snapshot(nowMs)` returns `{ points, opacity, state }` for drawing, aging the cache even without a new detector result.
- `reset(reason)` clears retained points, smoothing history, frame identity, and timestamps.

Use a local display frame ID based on the already checked video timestamp or an increasing fresh-result sequence. An unchanged frame cannot be accepted again to renew freshness.

### 5.1 Acceptance of a drawable pose

- Require one currently detected person and no subject discontinuity.
- Validate the expected landmark array shape and finite coordinate/visibility tuples before copying it.
- Retain the current `.4` in-frame point-validity rules. At least four drawable landmarks, a drawable torso anchor, and at least one drawable MediaPipe connection must exist before replacing the last usable full-pose snapshot.
- Exercise posture, arm crossing angle, `body.ready`, clipped framing, and outside-guide state are not skeleton visibility gates. Someone adjusting posture should still see their visible joints.
- The helper may accept a partial pose with drawable connections; this work does not require full-body visibility to draw a crossover exercise.
- Do not reconstruct a full body from a few isolated points. A weak result without drawable connections uses the brief retained-pose path instead of replacing a reliable skeleton with an unusable snapshot.
- Copy accepted point tuples. Never mutate the arrays returned by the detector or `BodyTracker`.

The MediaPipe connections list should be supplied to the helper or its validity check from the existing runtime constant. Do not duplicate a separate hard-coded skeleton topology.

### 5.2 Coordinate smoothing

Use a time-based exponential blend for consecutive accepted live detections:

`alpha = 1 - exp(-elapsedMs / POSE_SMOOTHING_MS)`.

Blend only finite drawable x/y coordinates. Keep current observation visibility/validity authoritative for deciding which live joints can be drawn. Do not turn an invalid joint into a valid measured joint.

On reacquisition after a missing interval, dimensions change, or subject discontinuity, re-anchor to the new accepted coordinates rather than interpolating across an old pose. The first accepted pose is displayed directly.

Keep storage bounded to the retained pose, smoothing state, and timestamps. No frame buffering, remote upload, predictive motion, person-recognition model, or additional dependency is needed.

### 5.3 Hard reset conditions

Clear retained overlay state immediately for:

- Multiple detected people.
- `body.subjectChanged`.
- Camera/session stop, finish, reset, arm/camera session change, and unmount.
- Camera/model exception or revoked/ended camera track.
- Video-dimension changes or non-finite/backward timestamps.

A missing-person result alone follows the short hold/fade policy. It does not authorize assuming the same person after the cache expires. Reacquisition starts a new visual pose; existing raw subject-change protections remain in charge of measurement continuity.

## 6. Renderer change

### Modify: `web/src/features/exercises/core/body-tracking.js`

Change only the `drawBody()` rendering contract for this work. Preserve `BodyTracker.update()`, its raw outputs, readiness, status text, existing thresholds, and subject-change logic.

Add an optional final overlay argument:

`drawBody(ctx, body, connections, width, height, overlay)`.

Behavior:

- Draw the guide and current raw body box as before.
- Draw skeleton points/connections from the supplied overlay snapshot, with its opacity applied only to the skeleton section.
- Use canvas `save()`/`restore()` so fading does not change the guide, box, later canvas operations, or their colors.
- An explicitly supplied snapshot with `points: null` means no skeleton. Never use `overlay.points || body.points`, which would resurrect the raw skeleton after expiration or a hard reset.
- For callers that omit the optional argument, retain the existing raw rendering contract.
- Preserve the existing anatomical connection list, coordinates, mirroring, point sizes, and line widths.

Do not change camera guidance or counting eligibility to achieve visual continuity.

## 7. Integrated animation-loop change

### Modify: `web/src/features/exercises/WorkoutScreen.jsx`

Create one `SkeletonOverlay` per active session alongside the current tracker/body objects in `stateRef.current`.

On a fresh video frame:

1. Run the existing detector once, using the existing video timestamp guard.
2. Build raw bodies and update `BodyTracker` exactly as before.
3. Update the exercise tracker from the existing raw `countingBodies(...)` path. Do not substitute overlay points.
4. Process the fresh body result through `SkeletonOverlay.observe(...)`.
5. Clear the canvas and draw the body/guide plus `overlay.snapshot(...)` in the same render callback.

Take a monotonic timestamp after synchronous inference for display acceptance/drawing. Do not repeatedly mark the same video frame as newly observed. Existing tracker time semantics remain unchanged in this visual-only work.

When the video timestamp has not advanced, or an active video temporarily has `readyState < 2`:

- Do not call the detector again on an unchanged frame.
- Continue requesting an animation frame and redraw the snapshot with its current age so it can fade/expire.
- Retain the current latest raw guide/box metadata only as drawing context; it cannot renew pose freshness.
- Keep the existing camera-paused message path and its current wording/timing. Let the display helper own skeleton expiration instead of independently clearing it at an inconsistent 800 ms deadline.
- Once the overlay is empty, avoid needless repeated canvas writes when neither drawing context nor opacity/state changes. Keep the video-frame/inference guard intact.

After more than 400 ms without a usable display pose, skeleton visibility expires on the next available animation callback. A blocked main thread cannot render a fade during the block. If human diagnosis shows long synchronous inference stalls are the primary failure, record that separately before proposing worker/delegate changes; cached rendering alone cannot fix a frozen main thread.

On lifecycle exits:

- Reset the overlay before clearing the canvas in `stopCamera()`.
- Keep existing unmount/generation protections and ensure any overlay instance cannot survive a late camera/model initialization result.
- Clear overlay state for subject discontinuity and multiple people before drawing that result.
- Camera selection and arm selection create a new session/cache through the current existing reset/start behavior.
- Camera/model error cleanup must not leave a retained skeleton visible over the placeholder.

Keep `snapshot.cue`, `bodyStatus` message selection, hold scoring, progress, totals, and `onBack` public props unchanged.

## 8. Files and ownership

| File | Action | Responsibility |
| --- | --- | --- |
| `web/src/features/exercises/core/skeleton-overlay.js` | Add | Display-only pose cache, age/expiry, coordinate smoothing, and explicit resets. |
| `web/src/features/exercises/core/body-tracking.js` | Modify renderer only | Optional skeleton snapshot and opacity in `drawBody()`; retain raw tracking/status behavior. |
| `web/src/features/exercises/WorkoutScreen.jsx` | Modify | Create/reset overlay state; feed fresh detector results; draw cached snapshots through no-new-frame paths. |
| `web/README.md` | Modify | Document short visual retention, actual tracking independence, direct flow, and tuning location. |
| `plans/web/skeleton-overlay-stability/plan.md` | Add | This specification and human review criteria. |
| `plans/web/skeleton-overlay-stability/todo.md` | Add | Ordered implementation checklist. |
| `plans/web/skeleton-overlay-stability/human-review.md` | Add during handoff | Actual camera observations, selected timings, and reviewer disposition. |

Preserve these existing files/contracts:

- `web/src/App.tsx` and `web/src/features/assessment/useAssessmentNavigation.ts`: direct mounting/navigation.
- `web/src/features/exercises/WorkoutScreen.d.ts`: unchanged `onBack` prop.
- `web/src/features/exercises/core/crossover-tracker.js`, `session.js`, `geometry.js`, and `rep-quality.js`: unchanged exercise measurements, smoothing, counting, and scoring.
- `web/src/App.css`: existing video/canvas alignment and mirroring; no styling changes required for canvas opacity.
- Dependencies, MediaPipe model, CPU delegate, `.55` detection/presence/tracking options, ports, and deployment configuration.
- All standalone coach source and the previous coach-note plan.

Existing unrelated working-tree changes must be left intact.

## 9. Implementation order

1. **Confirm the active dropout path with a camera:** identify whether whole-skeleton loss coincides with an empty/weak result, multiple-person result, frozen video, or runtime error. Use local developer inspection only; no footage or raw landmarks need to be saved/uploaded.
2. **Add the display helper and renderer contract:** establish bounded pose retention/fade and direct drawing from its snapshot without changing raw tracking.
3. **Wire the current workout loop and lifecycle:** keep aging without new detections, avoid stale-frame refresh, and hard-reset cache on exits/discontinuity.
4. **Human tune and document:** review real movement, return from brief dropout, actual exit, and camera lifecycle. Prefer the smallest grace period that removes brief visual dropouts without obvious stale-body drawing.

Tasks, dependencies, checkpoints, and acceptance criteria are in `todo.md`. No exercise/coach-note implementation is bundled with this work.

## 10. Human review and compilation

From `web/`, use the current integrated application:

```sh
bun run dev
```

Use the Vite URL and existing backend setup. Follow SLAP result `4860`, Crossover Arm Stretch video, and Continue. Start the camera explicitly. Review each anatomical arm in separate sessions.

Review observations:

1. Stand in frame and begin crossing the arm; the complete skeleton should not blank from a single empty/weak result.
2. Move through ordinary exercise positions and partially obscure the selected arm; skeleton persistence should tolerate short detector dips without a large jump on return.
3. Compare before/after source behavior and observe detection result count/quality at the instant of whole dropout. Record the actual cause when identifiable rather than assuming low confidence.
4. Briefly lose tracking for less than 200 ms; retained pose remains visible without renewed freshness.
5. Sustain loss beyond 200 ms; skeleton fades and is gone by the first available render at/after 400 ms.
6. Leave the frame completely; no frozen skeleton remains beyond its expiration budget.
7. Re-enter elsewhere; skeleton re-anchors to the new detection rather than moving a stale pose across the screen.
8. Introduce a second person or large subject jump; retained skeleton clears immediately instead of attaching to another person.
9. Pause/freeze the video stream; cached pose ages out without fresh detector results. Do not infer pose validity from continued animation callbacks.
10. Finish/reset, change arm/camera between sessions, Back to video, browser Back/Forward, or leave during initialization; no old skeleton returns in the next session or over the placeholder.
11. Confirm guide/box drawing and canvas/video alignment remain correct at narrow and desktop widths, such as 390 and 1440 CSS pixels, and after a dimension change.
12. Observe perceived delay during movement. If coordinate smoothing trails the person, reduce/disable it while preserving the primary short-dropout fix.
13. Confirm coach notes, hold/rest progress, and totals follow their existing raw tracking behavior while a cached visual skeleton is shown. No cached pose advances measurement.

Source quality/compilation commands, from `web/`:

```sh
bun run lint
bun run build
```

Record review results in `plans/web/skeleton-overlay-stability/human-review.md`: browser/device, selected arm, lighting, framing, observed dropout category, approximate inference/frame cadence, retention/fade perception, changed tuning values, lifecycle result, reviewer/date, and approved/needs-adjustment/not-reviewed disposition. Do not claim real-camera approval before it occurs.

## 11. Risks and completion criteria

| Risk | Control |
| --- | --- |
| Cached pose is mistaken for valid tracking by the engine. | Keep the cache strictly in the rendering path; retain the raw `countingBodies()` call. |
| Redrawing renews cache age indefinitely. | Only a unique newly accepted detector result updates freshness. |
| A stale skeleton follows a different person. | Immediate clear on multiple people/subject jump; short absolute age and direct re-anchor. |
| Smoothing adds visible lag. | Light time-based blending for consecutive live observations only; tune or disable based on human review. |
| Expired snapshot falls back to raw pose and reappears unexpectedly. | Distinguish omitted overlay from an explicit null snapshot. |
| Opacity leaks into other canvas elements. | Isolate skeleton drawing with canvas save/restore. |
| Main-thread inference stalls are hidden rather than addressed. | Diagnose actual cadence; record worker/performance work separately if supported by evidence. |

Completion means brief detector dips no longer instantly blank an established skeleton, stale overlays expire promptly, hard exits clear immediately, actual measurements and notes retain current behavior, compilation/source checks complete, and human review results are recorded accurately. Product implementation remains pending after this planning deliverable.
