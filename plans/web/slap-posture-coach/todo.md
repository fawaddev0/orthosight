> Superseded on 2026-12-08: the user requested direct integration in the web app. The iframe, separate service, and changes to the reference coach described below are not the current approach.

# SLAP posture coach implementation checklist

Status: Implementation complete; unchecked items require browser, hardware, or HTTPS deployment verification. See reference.md.

The architecture, full change manifest, behavior contract, and reasoning are in [plan.md](plan.md). Paths are relative to `/home/fawad/projects/orthosight`.

## Task 1: Configure the existing coach at launch

Add a validated URL-to-exercise adapter, then initialize the existing coach from it. Reserve embedded mode for the mounting handshake implemented in Task 3.

**Files:**
- Add `posture-correction/website/src/integration/launch-options.js`.
- Add `posture-correction/website/src/integration/launch-options.test.js`.
- Modify `posture-correction/website/src/App.jsx`.

**Acceptance criteria:**
- [x] `exercise=crossover-arm-stretch` selects crossover before any camera session.
- [x] Missing/invalid exercise values preserve squat; existing supported exercise IDs remain valid.
- [x] Left/right selection, Start session, tracker creation, and all core files remain unchanged in behavior.

**Verification:**
- [x] Write parser tests first and confirm failure before implementing the parser.
- [x] From the coach website run `pnpm exec node --test src/integration/launch-options.test.js`.
- [x] Run `pnpm test` and `pnpm build`.

**Dependencies:** None. **Scope:** Medium, three files.

## Task 2: Serve the coach through the shared origin

Make the launch URL work locally and in the repository's existing Vercel Services arrangement without combining app dependencies.

**Files:**
- Modify `posture-correction/website/vite.config.js`.
- Modify `web/vite.config.ts`.
- Modify `web/.env.example`.
- Modify `vercel.json`.
- Add `scripts/check-posture-routing.mjs`.

**Acceptance criteria:**
- [x] Coach base is `/posture-correction/`; strict coach ports are 5174 for development and 4174 for preview.
- [x] Web development/preview proxy coach traffic to their documented targets, including development HMR; `/api` still uses its current target.
- [ ] Vercel routes entry/assets to the `posture` service before the web catch-all, with correct static route lookup.

**Verification:**
- [x] Build both applications independently with the existing lockfiles.
- [x] Validate changed deployment configuration against the official schema; retain existing backend/web service settings.
- [x] Run `node scripts/check-posture-routing.mjs http://localhost:5173` with both development servers running.
- [x] Run `node scripts/check-posture-routing.mjs http://localhost:4173` with both preview servers running.
- [x] In a browser, confirm crossover query selection works through the web origin and standalone default remains squat.

**Dependencies:** Task 1. **Scope:** Medium, five files.

## Checkpoint: Foundation

- [x] Coach regression tests and both builds pass.
- [x] Public coach entry and its JavaScript/CSS load successfully through the web origin.
- [x] No tracker core, Python, data, backend, or mobile file changed.

## Task 3: Add the embedded workout screen

Create the web-owned iframe container and a minimal readiness handshake. Distinguish app boot failure from camera/model errors already handled by the coach.

**Files:**
- Add `web/src/features/exercises/WorkoutScreen.tsx`.
- Add `web/src/features/exercises/WorkoutScreen.test.tsx`.
- Modify `posture-correction/website/src/App.jsx` for its mount effect.

**Acceptance criteria:**
- [x] Iframe has the crossover launch URL, meaningful title, camera allowance, and an always-available Back action.
- [x] Only a validated ready message from the current same-origin iframe clears loading; 20-second boot timeout offers Retry.
- [x] Retry replaces the frame; unmount removes timers/listeners and allows the existing coach cleanup to release camera/model resources.

**Verification:**
- [x] Write failing host tests for readiness, invalid messages, timeout, retry, and Back before implementing the host.
- [x] From web run `bun run test --run src/features/exercises/WorkoutScreen.test.tsx`.
- [ ] Build both apps; browser-check that camera stays off until Start session and readiness does not start tracking.

**Dependencies:** Tasks 1 and 2. **Scope:** Medium, three files, including one already touched.

## Task 4: Connect SLAP navigation

Wire video Continue and Back, render the coach, and extend the existing history owner so exercise screens do not alter assessment answers.

**Files:**
- Modify `web/src/App.tsx`.
- Modify `web/src/App.css`.
- Modify `web/src/ExerciseVideo.test.tsx`.
- Modify `web/src/features/assessment/useAssessmentNavigation.ts`.
- Modify `web/src/features/assessment/navigation.test.tsx`.

**Acceptance criteria:**
- [x] SLAP node `4860` with a ready crossover video can open workout; loading/error states cannot. No video-completion requirement is added.
- [ ] Workout Back returns to video; video Back returns to the same result. Presentation-only Back/Forward never submits/undoes assessment answers, and reload returns to saved-assessment recovery.
- [x] Video requests are cancelled/ignored after leaving or retrying; repeated navigation leaves one active presentation and preserves assessment data. Layout works at 390 and 1440 px.

**Verification:**
- [x] Write failing flow/history tests before implementing navigation changes.
- [x] From web run `bun run test --run src/ExerciseVideo.test.tsx src/features/exercises/WorkoutScreen.test.tsx src/features/assessment/navigation.test.tsx`.
- [x] Run `bun run test --run`, `bun run lint`, `bun run build`, and `bun run check:parity --build`.
- [ ] Check browser Back/Forward, rapid navigation, restart/reset, late fetch responses, and unrelated diagnosis behavior.

**Dependencies:** Task 3. **Scope:** Medium, five files.

## Checkpoint: Patient flow

- [ ] SLAP result, video, and workout flow passes automated tests and browser checks.
- [x] Existing assessment navigation tests continue to pass.
- [ ] Returning from an active/starting session stops camera use; reentry starts a fresh session.
- [x] Existing coach core remains byte-identical.

## Task 5: Document and verify the integration

Document reproducible setup and record actual verification evidence without claiming unperformed hardware or deployment checks.

**Files:**
- Modify `web/README.md`.
- Modify `posture-correction/website/README.md`.
- Add `plans/web/slap-posture-coach/reference.md`.

**Acceptance criteria:**
- [x] Both READMEs explain their launch URLs, startup commands, dependencies, and configured development/preview ports.
- [ ] Evidence records both viewport checks, camera allow/deny, missing service/model handling, cleanup, build/test commands, and available preview routing checks.
- [x] Any unavailable real-camera or HTTPS deployment verification is identified explicitly.

**Verification:**
- [ ] Follow the documented commands against development and built preview.
- [ ] Start/finish crossover for each arm in separate sets using the existing controls; verify visible hold/rest feedback without changing thresholds.
- [ ] Leave during initialization and tracking; confirm camera indicator stops and no animation loop continues.
- [ ] Inspect network requests: frames are local; existing external model/WASM downloads remain expected.
- [ ] Run the routing checker against an available HTTPS preview before marking deployment verified. Publishing is outside this plan.
- [ ] Compare final diff with the implementation starting revision; confirm no generated `dist`, core tracker, Python, dataset, backend, or mobile changes.

**Dependencies:** Task 4. **Scope:** Medium, three files.

## Checkpoint: Complete

- [ ] All feature acceptance criteria and required checks pass.
- [x] Verification evidence matches checks actually performed.
- [x] Implementation matches the file manifest, or any justified scope change is documented.
- [ ] Patient flow is ready for review; no external publication was performed.
