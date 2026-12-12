> Superseded on 2026-12-08: the user requested direct integration in the web app. The iframe, separate service, and changes to the reference coach described below are not the current approach.

# SLAP video to crossover posture coach

Date: 2026-12-08

Status: Implemented; hardware, full browser acceptance, and HTTPS deployment verification remain outstanding. See reference.md.

Source inspected: `21c2e99`, with a clean working tree before this planning pass.

## Outcome

From the web SLAP result (`4860`), the patient plays the Crossover Arm Stretch video, then clicks Continue to open the existing browser posture coach inside OrthoSight. Crossover Arm Stretch is selected on entry. The patient can select either anatomical arm and use the existing Start session control to begin camera tracking. Returning to the video or result retains the assessment.

This plan implements the overview already presented. “Start by default” means selecting crossover when the coach opens; camera capture still begins through the coach's existing Start session control and browser permission. The standalone coach keeps squat as its default when no launch configuration is supplied. Other exercises remain available through its existing selector.

## Evidence from the current code

- `web/src/App.tsx` fetches the crossover video and renders a dedicated video screen. Both video navigation buttons currently lack click handlers.
- `web/src/features/assessment/ResultStep.tsx` renders recommendations for SLAP node `4860`; `ExerciseList.tsx` already connects the crossover play button.
- The website is Vite/React/TypeScript, despite the root overview's older Next.js description.
- `posture-correction/website/src/App.jsx` already runs live MediaPipe tracking in the browser. Its initial exercise is `squat`.
- `posture-correction/website/src/core/crossover-tracker.js` already implements crossover tracking for both arms, 30 observed seconds of holding, release/rest, scoring, and interrupted-tracking rules.
- The web app uses React 19; the coach uses React 18. Each app has its own styles and dependency lockfile.
- `web/src/features/assessment/useAssessmentNavigation.ts` already owns assessment browser history. Adding a second independent history listener could advance the assessment accidentally.
- Root `vercel.json` already defines independently built backend and web services, with the web catch-all last.

## Architecture and reasoning

### Reuse the browser coach in an iframe

Render a full-width coach iframe inside a web-owned workout screen. Its URL is:

```text
/posture-correction/?exercise=crossover-arm-stretch&embedded=1
```

The iframe isolates React versions, styles, and the MediaPipe lifecycle. It avoids importing the coach's JSX into the TypeScript application or porting the tracker. Both applications remain on the same public origin. Frames continue to be processed locally by the existing browser code.

### Treat launch configuration as an adapter

Add a small, dependency-free launch-options module. Accept only exercise IDs already present in `EXERCISE_OPTIONS`. Missing or unsupported IDs fall back to the existing standalone default. The adapter reads configuration once at startup; it does not change selection during an active set.

No arm is inferred from diagnosis text. Preserve the current left-arm default and visible left/right control. Changing arm retains the coach's current reset behavior.

### Keep one browser-history owner

Extend the existing assessment navigation hook with presentation states `assessment`, `video`, and `workout`. Video and workout entries retain the same assessment session/depth marker. Moving between these entries must not submit an answer or invoke assessment Back. Moving beyond the result into an earlier assessment entry still invokes the existing assessment navigation.

Keep video loading data in `App.tsx`, separately from navigation. Reload returns to the existing saved-assessment recovery experience rather than attempting to restore a live camera session. Normalize an unavailable presentation entry instead of showing an empty player or workout.

### Confirm that the embedded app mounted

When `embedded=1` and the coach is framed, it sends `{type: 'orthosight:coach-ready', version: 1}` after mounting. Send only to `window.location.origin`. The host accepts this message only from the expected origin and the current iframe's `contentWindow`, with a validated payload.

This confirms application readiness, not camera readiness. An iframe load event alone can also occur for a fallback HTML page or error document. Show loading until the handshake arrives; after 20 seconds show a retry state. Retry creates a fresh iframe and invalidates messages from the previous frame. No patient data, pose landmarks, or session scores cross this message channel.

### Give the coach its own existing-style Vercel service

Add a Vite service rooted at `posture-correction/website`, rather than copying build output into the web app. Build each app with its own lockfile and dependency versions. Route `/posture-correction` and `/posture-correction/(.*)` before the web catch-all. Configure the service lookup path to map the public prefix to the coach's root static output, including its `assets` directory. Verify the deployed HTML and asset responses, not only the configuration syntax.

For local development, run the coach on port 5174 and proxy the same public prefix through the web server. Preserve that prefix at the development upstream because the coach's Vite base is `/posture-correction/`. Proxy WebSocket traffic for coach HMR. Use a separate preview target on port 4174 when testing built output.

## File-by-file change manifest

All paths below are relative to `/home/fawad/projects/orthosight`.

| File | Action | Exact responsibility |
| --- | --- | --- |
| `posture-correction/website/src/integration/launch-options.js` | Add | Parse exercise and embedded launch options; validate exercise IDs against the existing options; preserve the standalone default. Keep parsing pure and independently testable. |
| `posture-correction/website/src/integration/launch-options.test.js` | Add | Cover crossover selection, other supported IDs, missing/unknown values, and explicit embedded-mode parsing. |
| `posture-correction/website/src/App.jsx` | Modify | Initialize exercise from launch options; emit the embedded-ready message after mount. Reuse existing Start session, tracker creation, reset, Finish set, and unmount cleanup. |
| `posture-correction/website/vite.config.js` | Modify | Set base `/posture-correction/`; reserve strict development port 5174 and preview port 4174; keep the current React plugin and build output. |
| `web/vite.config.ts` | Modify | Add the coach development proxy with WebSocket support and a preview proxy for built coach output. Keep `/api` proxy behavior. |
| `web/.env.example` | Modify | Document `ORTHOSIGHT_POSTURE_URL` default `http://127.0.0.1:5174` and `ORTHOSIGHT_POSTURE_PREVIEW_URL` default `http://127.0.0.1:4174`. These are server-side proxy settings, not iframe-origin overrides. |
| `vercel.json` | Modify | Add the `posture` Vite service; route the coach entry and all coach assets before the existing web catch-all; map root static lookup correctly; retain backend and web definitions. |
| `scripts/check-posture-routing.mjs` | Add | Accept a base URL; fetch the coach entry and its referenced scripts/styles; fail for missing assets, HTML returned as JavaScript/CSS, or public asset URLs escaping the coach prefix. Work against development, local preview, and an available deployment. |
| `web/src/features/exercises/WorkoutScreen.tsx` | Add | Render accessible workout heading, Back to video, titled same-origin iframe with camera permission, loading status, boot timeout, and retry. Validate readiness messages and remove listeners/timers on unmount. |
| `web/src/features/exercises/WorkoutScreen.test.tsx` | Add | Test configured crossover URL, camera allowance, valid readiness, rejected origins/sources/payloads, boot timeout, retry, Back callback, and listener/timer cleanup. Use fake timers and mocked messages rather than running MediaPipe in jsdom. |
| `web/src/App.tsx` | Modify | Connect SLAP video Continue to workout presentation, connect video Back to results, render workout screen, retain assessment/video data, and unmount video when workout opens. Make video requests cancellable and ignore late responses after leaving/retrying. Gate the new transition to SLAP node `4860` and a successfully loaded crossover video. |
| `web/src/App.css` | Modify | Add scoped workout-shell, iframe, loading, and failure layouts. Fit narrow and desktop widths, preserve safe areas and visible keyboard focus, and avoid coach stylesheet changes. |
| `web/src/ExerciseVideo.test.tsx` | Modify | Extend the existing video test with SLAP Continue, correct coach launch, video/results Back, loading/error gating, request cancellation, repeated navigation, and preserved assessment state. Cover an unrelated diagnosis to ensure it does not acquire the SLAP workout transition. |
| `web/src/features/assessment/useAssessmentNavigation.ts` | Modify | Add presentation entries and expose current presentation/open-presentation behavior. Ensure browser Back/Forward between result, video, and workout never duplicates assessment transitions; retain restart/reset semantics and handle reload fallback. |
| `web/src/features/assessment/navigation.test.tsx` | Modify | Retain existing cases; add presentation Back/Forward, crossing into earlier assessment history, rapid navigation, reset with presentation entries, and reload without usable transient video data. |
| `web/README.md` | Modify | Document the result/video/workout flow, separate coach development terminal, dependency installation, proxy variables, build/preview commands, routing checks, and runtime verification limits. |
| `posture-correction/website/README.md` | Modify | Document the new base URL, validated launch parameters, embedded readiness, unchanged standalone exercise default, arm selection, and existing camera startup. |
| `plans/web/slap-posture-coach/reference.md` | Add during verification | Record commands/results, browser widths, camera allow/deny and cleanup outcomes, routing evidence, screenshots if useful, and any unverified deployment or hardware checks. |

Planning deliverables created now are `plans/web/slap-posture-coach/plan.md` and `plans/web/slap-posture-coach/todo.md`. No application source or deployment configuration changes belong to this planning pass.

## Ordered implementation slices

1. **Launch configuration:** add tested launch parsing and initialize the existing coach; preserve the standalone path. Three files.
2. **Reachable coach:** configure both Vite servers and the independent Vercel service; add routing verification. Five files.
3. **Foundation checkpoint:** confirm standalone crossover entry and built asset loading before connecting the assessment UI.
4. **Workout container:** add the iframe screen and readiness/error tests. Two files. Complete the small ready-message effect in the coach App from slice 1.
5. **Patient flow:** wire SLAP Continue/Back, presentation history, scoped CSS, and cancelled video requests. Five application/test files.
6. **Flow checkpoint:** verify result/video/workout navigation and regression tests; confirm no changes to the tracker core.
7. **Handoff:** update both READMEs and record real-browser/build evidence. Three files.

Detailed acceptance criteria and commands are in `todo.md`. Write failing behavior tests before the corresponding feature code. Use existing test runners; no new package is required for this integration.

## Interaction contract

| Action or condition | Expected behavior |
| --- | --- |
| SLAP crossover video is loading or failed | Continue is disabled; existing retry remains usable. |
| Continue after the video loads | Video unmounts; coach screen opens with crossover selected. Do not require watching the whole video. |
| Coach mounts | Host loading status clears after its validated ready message. Camera stays off. |
| Start session | Existing camera permission/model initialization begins; existing coach errors and retry controls remain responsible for camera/model failures. |
| Left/right selection | Existing coach behavior applies; changing arm resets the set and is unavailable while starting/active. |
| Back to video during an active or starting set | Remove iframe; release camera stream, animation loop, and landmarker. Show the previously fetched video URL. |
| Video Back | Return to the same SLAP result and recommendations. |
| Browser Back/Forward | Follow presentation entries without submitting or undoing assessment answers until an earlier assessment entry is reached. Reentering workout starts a fresh ready session. |
| Coach HTML, script, or service is unavailable | Keep Back available; show host boot failure and Retry after timeout. |
| Rapid Continue, Back, and Retry | No duplicate iframe, stale readiness event, reopened player from a late fetch, or retained camera. |
| Browser reload | Use existing assessment recovery; do not restore a camera session or persist workout state. |
| Open standalone coach without exercise query | Preserve squat default and current exercise selector. |

## Preservation and scope

Keep all `posture-correction/website/src/core/*` files byte-identical, including `crossover-tracker.js`, `exercise-tracker.js`, `body-tracking.js`, `geometry.js`, `coaches.js`, `rep-quality.js`, `session.js`, and their existing tests. Do not rewrite the Python pipeline, MediaPipe model/version, thresholds, hold/rest timing, scoring, or tracking-loss behavior.

No backend, API schema, RAG, mobile, clinical data, assessment storage schema, or recommendation changes are required. Keep all `layer*.json` files read-only. Do not add TypeScript `any` or Python `typing.Any`. Keep lockfiles and dependencies as they are unless implementation exposes a concrete installation problem; investigate that problem before widening scope. Do not commit generated `dist` changes.

## Verification strategy

### Automated checks

From `posture-correction/website`:

```sh
pnpm install --frozen-lockfile
pnpm exec node --test src/integration/launch-options.test.js
pnpm test
pnpm build
```

From `web`:

```sh
bun install --frozen-lockfile
bun run test --run src/ExerciseVideo.test.tsx src/features/exercises/WorkoutScreen.test.tsx src/features/assessment/navigation.test.tsx
bun run test --run
bun run lint
bun run build
bun run check:parity --build
```

Do not run package installs during this planning pass. Browser tests must not load the model or depend on a real camera. Existing tracker tests remain the regression evidence for counting, scores, pauses, and both arms.

### Local integration

Run the existing backend as needed for the assessment. In separate terminals, run `pnpm dev` from the coach website and `bun run dev` from web. From the repository root run:

```sh
node scripts/check-posture-routing.mjs http://localhost:5173
```

For built output, run `pnpm exec vite preview` from the coach website and `bun run preview` from web. Their configured preview ports are 4174 and the existing web default 4173. Then run:

```sh
node scripts/check-posture-routing.mjs http://localhost:4173
```

### Browser acceptance

- At widths 390 and 1440, complete the SLAP recommendation/video/Continue flow and confirm crossover is selected before Start session.
- Allow camera access, exercise left/right selection in separate sets, and confirm the existing hold/rest guidance and score display are available.
- Deny camera access and confirm the existing message/retry. Test a missing coach service and a failed model load as distinct failures.
- Leave during model initialization and during an active session. Confirm the camera indicator clears and no MediaPipe animation continues. Reenter and start a fresh session.
- Check keyboard navigation, iframe title/focus access, Back availability, and no horizontal clipping.
- Confirm no pose frames are uploaded; existing WASM/model downloads still occur and need network access.
- Run routing checks against an available HTTPS preview before calling deployment verified. If no preview or physical camera is available, record that limit instead of claiming the check passed.

### Final diff review

Confirm only planned files changed. Compare `posture-correction/website/src/core` and Python pipeline files with the implementation starting revision. Confirm generated outputs, datasets, backend, and mobile have no changes. Recheck `git status` before reporting completion.

## Risks and mitigations

- **Service prefix mismatch:** public URLs and static lookup paths differ. Test the actual entry HTML, JavaScript, CSS, and query-bearing iframe URL in built preview and Vercel preview.
- **Browser history conflict:** implement presentation navigation inside the existing hook and test that assessment Back is not called for presentation-only movement.
- **False iframe success:** use the ready handshake instead of treating iframe load as proof the coach mounted.
- **Late asynchronous work:** cancel video fetches, reject messages from old frames, and verify existing generation guards release late camera/model results after iframe removal.
- **Camera permissions:** explicitly allow camera on the iframe; use HTTPS or localhost and preserve the existing permission-error UI. Do not impose a sandbox that removes the same-origin context needed by camera access.
- **Initial load/network cost:** load the separate coach only after Continue; preserve current model/WASM versions and explain first-start downloads in documentation.

## Decisions and remaining evidence

No product question blocks this plan. Scope is web SLAP integration, crossover preselection, and the existing explicit camera start. Actual camera behavior and Vercel path mapping remain implementation acceptance checks, not facts established by planning. This plan does not authorize publishing or change external project settings.

## Official references

- [Vite 6 public base path](https://v6.vite.dev/guide/build#public-base-path): nested coach asset URLs.
- [Vite 6 server proxy](https://v6.vite.dev/config/server-options#server-proxy): local same-origin routing and WebSocket proxy.
- [Vite preview options](https://vite.dev/config/preview-options): separate built-output proxy target.
- [Vercel Services guide](https://vercel.com/kb/guide/vercel-services): existing-style independent service builds, rewrite ordering, and service lookup paths.
- [Vercel configuration schema](https://openapi.vercel.sh/vercel.json): validate the service and rewrite configuration used by this repository.
- [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia): camera permissions, iframe delegation, and secure contexts.
