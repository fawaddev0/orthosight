# Camera lag and progress reset investigation

## Current follow-up: captured logs and offline reproductions, 2026-12-08

The findings below this follow-up describe an earlier code snapshot. This section
records the newer single-person/Lite run and the defects reproduced afterward.
The user's current constraints are to establish the cause and avoid sustained
phone work. This follow-up uses existing terminal logs and computer-only tests;
it does not start a camera, benchmark the phone, or change device settings.

### Measured native bottleneck

The captured buffer contains 23 native measurement windows: 197 inferences in
24.47 seconds, or 8.05 FPS. Per-window throughput ranges from 6.62 to 8.49 FPS.
Weighted mean synchronous inference time is 78.25 ms, with window means of
72.37–99.08 ms. The installed Android `PoseModel.kt` explicitly selects the CPU
delegate. Inference alone exceeds the entire 66.67 ms budget for 15 FPS.

Observed, inference, and dispatched-result counts match, with zero rate-limited
inference skips. This locates the throughput limit in the native camera/analysis
path rather than the configured 15 FPS cap. The average native frame interval is
124.22 ms. Its 45.97 ms difference from measured inference includes other work
and scheduling; the existing metrics do not attribute that difference to specific
stages. It must not be presented as a measured bitmap conversion duration.

There are 22 complete application windows: 186 accepted frames, zero rejected
frames, 158.32 ms mean result age, 22 uncertain-continuity frames, eight
missing-joint frames, and 14 torso-drift frames. Logs include
`person-discontinuity` and a zero-person result. The thermal flag is `fair`.
No raw joint coordinates or individual confidence scores were logged.

### Reproduced application defects

1. **Continuity depends on FPS.** The previous identity reference moved by a
   fixed 15% per frame. With identical gradual translation of a fully visible
   torso at 300 pixels/second, the old implementation reports uncertainty at
   1.875 seconds and a person change at 2.000 seconds when sampled at 8 FPS.
   The same movement at 15 and 30 FPS causes no event. `CrossoverTracker` resets
   the unfinished hold on this event. The regression test reproduces the false
   event without a camera, missing joints, or a change of person. Time-based
   reference updates eliminate that reproduced cadence dependence.
2. **The overlay combines observations from different times.** When the current
   wrist is missing, the previous renderer retains the old wrist for up to
   400 ms while updating the elbow. A component reproduction still draws all
   six lines after the wrist becomes invalid, including the stale forearm.
   Another reproduction still draws all six lines after a zero-person result.
   Current-frame invalidation and clearing zero-person results remove these
   reproduced ghost skeletons.

The corresponding application corrections were made before the user's latest
root-cause-only instruction. Offline verification passes 86 tests, lint,
typecheck, and Android export. No FPS improvement or physical-device visual
acceptance is claimed.

### Remaining uncertainty

These reproductions prove application failure mechanisms, not that every event
in the phone session had the same trigger. Aggregate counters cannot establish
why the raw detector sometimes misses a body or returns unstable joint geometry.
Do not attribute that to lighting, occlusion, Lite accuracy, or thermal throttling
without additional evidence. The CPU bottleneck, FPS-dependent continuity, and
stale-joint rendering are established independently of those possibilities.

## Earlier investigation (historical)

Investigated 2026-12-08. This earlier pass was read-only; no application changes or automated tests were made during that pass.

## Findings and confidence

There are separate issues: native result throughput, visual overlay stability, and exercise measurement resets. The user reports seeing “Show shoulders/hips” or “keep torso steady” around resets. This points to the missing-joints/torso-drift rejection path, whose 0.8-second timeout discards unfinished hold progress. The exact underlying trigger (presence confidence, visibility, actual movement, or unstable geometry) and the native FPS bottleneck still require a live trace.

## Root-cause chain supported by the report

Required landmark rejection or torso drift causes `pause()`; continuing rejection for more than 800 ms clears the unfinished hold. The app also disables the entire skeleton on any pause. This combines a visually abrupt dropout with loss of progress. The feedback controller confirms ordinary corrections after 2,000 ms, longer than the 800 ms hold-discard window, so the hold can reset before the matching correction becomes visible. These are separate budgets with conflicting user-visible behavior, not evidence that a single missing frame resets a hold.

Mobile's stricter presence/visibility combination is a verified contributor candidate for missing-joint rejection; a measured presence failure during the reported event has not yet been established. Likewise, reported torso-drift feedback does not distinguish genuine movement from noisy landmarks. Do not report either hypothesis as a measured detector defect.

### 1. Measurement smoothing exists; display smoothing does not match web

Both trackers already smooth accepted measurement coordinates with alpha 0.65:

- `mobile/src/features/exercises/core/tracker.ts:43`
- `web/src/features/exercises/core/geometry.js:32`, used by `crossover-tracker.js`.

The website additionally runs a separate display-only `SkeletonOverlay`: 60 ms time-based smoothing, 200 ms retention, and fade/expiration by 400 ms. It draws independently of tracker pause state.

Mobile instead renders the library's raw pose skeleton, and `WorkoutScreen.tsx:85` switches `skeleton` to false for every tracker pause. The installed library clears the overlay immediately when disabled (`src/components/PoseCameraView.tsx:138`). Empty results also replace the displayed pose; there is no equivalent per-joint retention/fade policy in this path.

**Confirmed effect:** a brief confidence or geometry failure can make the entire skeleton vanish, even while the underlying hold is only paused. This explains visual flicker; it does not prove low camera capture FPS. Adding another measurement smoother would not fix the missing display behavior.

### 2. Mobile rejects some landmarks that web accepts

- Web `toPixelPoints`, `web/src/features/exercises/core/geometry.js:82`, uses `visibility` as landmark confidence.
- Mobile `WorkoutScreen.tsx:29` uses `Math.min(visibility, presence)`.
- Mobile `tracker.ts:42` requires both shoulders, both hips, and the selected elbow/wrist to pass the 0.4 threshold before measurement smoothing occurs.
- The library skeleton itself uses visibility, not this combined threshold.

**Confirmed effect:** with visibility >= 0.4 and presence < 0.4, web accepts a joint while mobile rejects it. The displayed skeleton can initially look plausible while the tracker pauses. This is an input-contract mismatch, not a lack of tracker smoothing. Whether it accounts for the reported workout requires actual visibility/presence evidence for required joints.

### 3. Tracker deliberately discards an unfinished hold after interruptions

`mobile/src/features/exercises/core/tracker.ts` clears `pending` in these paths:

- `pause()` after more than 0.8 seconds of uninterrupted invalid tracking (`:29–32`). Missing joints, framing, drift, and uncertain continuity all share this timer.
- Any interval between accepted frames greater than 0.8 seconds (`:37–38`).
- Multiple detected people or confirmed continuity change (`:39`).
- A confirmed arm release over 0.3 seconds (`:60`).

Rest has a separate reset when crossing back into the stretch for at least 0.3 seconds (`:55`). Completed reps are not deleted by these tracker interruption paths.

The web tracker also has the 0.8-second interruption policy. A single skipped frame at a genuine 12–15 FPS cannot by itself explain a reset. Repeated rejection, a long actual processing/delivery gap, confirmed release, or a continuity event can.

**Confirmed effect:** transport gaps and invalid tracking currently erase earned unfinished-hold progress instead of preserving it while paused. Changing this policy to preserve progress is a behavior change beyond copying the current web tracker. Its recovery/identity rules must be explicit; missing time must never earn hold/rest credit.

### 4. Result-age checks include inference and delivery time

Android's installed native module stamps `receivedAtMs` before bitmap transformation and synchronous inference (`ExpoMediaPipePoseView.kt:294–314`). Mobile rejects a result when `Date.now() - receivedAtMs > 800` (`WorkoutScreen.tsx:27`). Its watchdog uses the same timestamp (`:24`).

Consequently a newly delivered result can be rejected because processing and delivery already consumed 800 ms. Repeated rejected results leave the tracker without updates; the next accepted result can trigger the gap reset above. The native skeleton path receives decoded results before the application handler accepts or rejects them.

**Confirmed conditional failure:** if preprocessing + inference + delivery exceeds 800 ms, the app drops those results. The current evidence does not show that this threshold was reached on this phone. Measure inference duration separately from complete result age and arrival intervals; do not simply remove freshness validation.

### 5. Mobile UI still updates with almost every valid hold frame

Web publishes its regular UI snapshot approximately every 150 ms. Mobile's equality guard compares continuously changing progress, so it still publishes most valid hold/rest frames. Memoization protects the camera from many parent renders, but does not remove the library's own frame/schema/SVG work or native inference cost.

**Confirmed architectural difference, unmeasured impact:** screen update rate is higher than the web's. It is not yet justified as the dominant FPS cause.

### 6. A separate continuity parity defect can produce false resets

Web requires at least two common anchors when confirming a candidate subject change (`person-continuity.js`). Mobile's corresponding `every()` check lacks that minimum (`continuity.ts:20`). An empty or one-anchor overlap can therefore satisfy mobile's compatibility test and eventually emit `discontinuity` when web would continue uncertainty/candidate acquisition.

**Confirmed code defect:** the parity guard is missing. Its occurrence during the reported workout is unverified. It should be corrected independently of any model or display tuning.

## Native throughput: suspected cost, not established root cause

The installed Android implementation runs the Full model with a CPU delegate, up to two poses, requested 1280×720 analysis, RGBA conversion, and bitmap rotation/cropping. Inference runs serially on a native worker. CameraX already uses `KEEP_ONLY_LATEST`, so adding another native input queue or JavaScript worker is not an evidence-based first fix. Requested 15 FPS is a cap, not a measured result rate.

Lite, lower resolution, a GPU delegate, or changing callback cadence must follow measurements. The installed public camera API has no resolution/delegate option, and Lite requires an actual local asset. Neither web-style skeleton smoothing nor longer reset timeouts makes inference execute faster.

## Device evidence collected

- Connected phone: Samsung SM-A075F; Android 16 was identified during the earlier implementation.
- App process: PID 26155 during this investigation.
- Camera service history showed the app's front camera sessions ending at 12:22:49 in device log time; there was no active camera client when sampled. The device log time is retained as reported and has not been converted to the user's timezone.
- Existing filtered ReactNativeJS logs contained no `Coach performance` measurements.
- Existing cumulative UI statistics: 32,161 rendered frames, 11 ms median, 20 ms p95, 32 ms p99; modern and legacy jank counters disagreed. These include other screens and do not measure camera preview, JS throughput, or inference, so they cannot locate the workout bottleneck.
- A CPU-thread snapshot was taken while camera analysis was inactive. It cannot establish inference saturation.

No phone restart, camera start, settings change, model switch, or app-source modification was performed. No automated tests were run.

## Evidence needed before choosing the performance fix

Collect one active workout reproduction with opt-in, aggregate diagnostics:

1. Native observed/inference/result FPS and average inference duration, plus actual configured dimensions and thermal state.
2. Application arrival intervals, result age, handler duration, and accepted/rejected counts with rejection reasons.
3. Each actual progress reset's reason, prior phase, earned seconds, invalid-duration/gap length, pose count, and continuity outcome. Report counts of required landmarks failing visibility versus presence; no raw coordinates or video are necessary.
4. UI update cadence and overlay enabled/disabled transitions, synchronized to the same session.

These distinguish slow native inference, slow JavaScript delivery, excessive confidence rejection, visual flicker, and false continuity resets. Do not use an inactive-camera sample as the baseline or claim an FPS root cause from source configuration alone.

## Revised implementation order after diagnosis

1. Identify the observed reset reason and dominant timing cost from the trace above.
2. Correct confirmed confidence/continuity parity defects, then define pause-versus-reset semantics for transport/visibility loss. Preserve earned progress through recoverable loss without crediting unobserved time; explicitly revalidate the same subject before resuming, and end the interrupted attempt when identity cannot be established. Show an immediate operational “Tracking paused; progress saved” state separately from delayed exercise corrections. Do not let a delayed cue hide the reason for a discarded attempt. Genuine confirmed arm release and identity change retain explicit restart behavior.
3. Port the web's display-only smoothing, per-joint retention and fade into mobile-owned TypeScript code. Keep cached visual coordinates out of measurement. Clear immediately for person/session/camera changes and errors. Do not import frontend web files into mobile or patch installed dependencies as an application fix.
4. Throttle presentation updates using elapsed time, publishing important transitions immediately. Keep observation processing separate.
5. Change native/model processing only if the measured bottleneck warrants it; compare the same phone and movement before/after.
6. Run lint/typecheck and human camera acceptance. Automated tests remain excluded per the user's instruction.

The prior UI work remains in place. The full implementation plan should be revised after the active diagnostic trace identifies the reported failure path.
