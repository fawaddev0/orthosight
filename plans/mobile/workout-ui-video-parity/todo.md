# Workout UI and video implementation checklist

These tasks are planned, not implemented. Read [plan.md](plan.md) first. Scope estimates count likely implementation and test files; split a task if it grows beyond five files.

## U1 — Freeze the website parity reference

Capture current recommendation and video states, phone screenshots, source revision/hashes, and the user decisions. Record unavailable website controls and native media-control tolerances.

- [ ] Acceptance: The reference covers ready/insufficient evidence, dosage variations, available/unavailable exercises, and loading/ready/error video states.
- [ ] Acceptance: Platform and exercise scope are explicit; unresolved decisions remain marked pending.
- [ ] Verification: Review captures against `ResultStep.tsx`, `ExerciseList.tsx`, `App.tsx`, and `App.css`; run focused website list/video tests and record their actual outcomes.

Dependencies: None. Likely files: this plan and a new `reference.md` plus screenshot evidence in this directory. Scope: Small documentation task.

## U2 — Expose the existing signed video through the mobile API

Reuse the existing fixed-object signing helper for the mobile endpoint without changing the web endpoint.

- [ ] Acceptance: Both web and mobile video routes return the same typed response and `Cache-Control: no-store`; private credentials remain server-side.
- [ ] Acceptance: Existing configuration, signing failure, and malformed signed-path handling remain covered.
- [ ] Verification: From `backend/`, run the available project runner for `pytest tests/test_exercise_video.py -v`, `mypy --strict src/api`, and `ruff check src/api`.

Dependencies: U1 scope. Likely files: `backend/src/api/exercise_video.py`, `backend/tests/test_exercise_video.py`. Scope: Small, 2 files.

## U3 — Synchronize the OpenAPI contract

Export the schema from the actual FastAPI app, refresh both client fixtures, and regenerate types rather than hand-editing generated output. The website parity checker requires byte-identical web/mobile contracts.

- [ ] Acceptance: Both snapshots and generated type files include the mobile video route and `VideoURL` response, remain byte-identical across web/mobile, and retain existing plan contracts.
- [ ] Verification: Run `bun run generate:api`, synchronize the generated file to web, run focused `tests/api/contracts.test.ts` and `bun run typecheck` from `mobile/`, then `bun run check:parity` from `web/`; review schema changes for unrelated drift.

Dependencies: U2. Likely files: `mobile/tests/fixtures/openapi.json`, `mobile/src/api/generated.ts`, `web/src/test/fixtures/openapi.json`, `web/src/api/generated.ts`, `mobile/tests/api/contracts.test.ts`. Scope: Medium, 5 files.

## U4 — Fetch validated, transient video URLs

Implement the media GET client with timeout, cancellation, URL validation, and explicit failures using existing API-base conventions.

- [ ] Acceptance: Requests use `/api/v1/mobile/...`, time out after 15 seconds, and ignore cancelled or superseded responses.
- [ ] Acceptance: Invalid responses and unsafe playback URLs fail clearly; retries request a new URL. Signed URLs are not stored or logged.
- [ ] Verification: Focused Jest tests cover success, HTTP errors, malformed data, timeout, cancellation, and stale responses; typecheck passes.

Dependencies: U3. Likely files: `mobile/src/api/client.ts`, `mobile/src/api/validation.ts`, `mobile/src/api/contracts.ts`, `mobile/tests/api/client.test.ts`, a focused media validation test. Scope: Medium, 5 files.

## Checkpoint A — Contract ready

- [ ] U1–U4 meet their acceptance criteria; the web endpoint and existing assessment client still work.
- [ ] Record focused test outcomes and remaining decisions. No application rollout occurs at this checkpoint.

## U5 — Preserve one assessment across exercise routes

Move controller ownership into a shared provider above the router stack and restrict assessment Back handling to its focused screen.

- [ ] Acceptance: Routes read the same active snapshot/plan; no second controller or duplicate persistence writer is created.
- [ ] Acceptance: Returning to results preserves answers, diagnosis, plan, and drafts; invalid/cold-start exercise context falls back safely.
- [ ] Verification: Navigation tests exercise hardware Back, route blur, remount, and restart without invoking assessment Back from a child route; existing controller/storage tests pass.

Dependencies: U1. Likely files: `mobile/src/app/_layout.tsx`, `mobile/src/app/index.tsx`, new assessment provider, new typed exercise capability module, focused navigation test. Scope: Medium, 5 files.

## U6 — Match the website recommendation UI

Replace the plain exercise text with the numbered playlist layout and align the affected result-state copy and heading.

- [ ] Acceptance: Names, dosage fallbacks, singular/plural, row order, fonts, spacing, colors, and result next-step visibility match the reference.
- [ ] Acceptance: Only eligible crossover opens video; other controls visibly communicate unavailable status and never act as inert enabled buttons.
- [ ] Verification: Extend `tests/assessment/exercise-list.test.tsx`; check supported result IDs and insufficient-evidence behavior; compare paired phone screenshots and larger text.

Dependencies: U1, U5. Likely files: existing `ExerciseList.tsx`, its test, `src/app/index.tsx`, optionally a focused result component/test. Scope: Medium, 3–5 files.

## U7 — Add SDK-compatible video support

Install `expo-video` using `bunx expo install expo-video`; inspect the SDK-57 documentation and resolve compatibility without an SDK upgrade.

- [ ] Acceptance: Dependency versions match Expo 57; native development builds include the player. Background playback and recording are not enabled.
- [ ] Verification: Run `bunx expo-doctor`, lint and typecheck; confirm the development build can load the native video module on selected platforms.

Dependencies: U1. Likely files: `mobile/package.json`, `mobile/bun.lock`, `mobile/app.json` only if documented configuration is necessary. Scope: Small, 2–3 files.

## Checkpoint B — Recommendations ready

- [ ] U5–U7 pass existing controller/storage tests, focused recommendation tests, lint, and typecheck.
- [ ] Save the paired recommendation screenshots and native player build evidence.

## U8 — Implement the native video page

Build the thin Expo Router route and native screen using the validated media client and shared exercise context.

- [ ] Acceptance: Loading, buffering, ready, fetch error, playback error, retry, Back, and Continue readiness are visible and accessible.
- [ ] Acceptance: Video pauses on blur/background and releases on unmount; cancelled requests cannot reopen the player. The assessment remains intact.
- [ ] Acceptance: The screen matches the website phone layout within the documented native-control tolerance.
- [ ] Verification: Focused component tests mock player events and cancellation; physical-device playback verifies the real player and background behavior.

Dependencies: U4, U5, U7. Likely files: `src/app/exercises/[exerciseId]/video.tsx`, new `VideoScreen.tsx`, focused screen test, optionally player lifecycle hook/test. Scope: Medium, 3–5 files.

## U9 — Complete the handoff and acceptance evidence

Connect Continue to the real coach from Plan 2. Review the entire recommendation/video journey without exposing an unfinished destination.

- [ ] Acceptance: Results, video, and coach Back paths retain the original plan and diagnosis. Continue cannot open coaching from a loading, failed, or unavailable video.
- [ ] Acceptance: Cold starts resume results; unsupported routes recover safely. Selected platforms have paired screenshots and real playback evidence.
- [ ] Verification: Run `bun run lint`, `bun run typecheck`, focused video/navigation tests, and existing controller/storage regressions. Record physical-device outcomes and any limitations in `reference.md`.

Dependencies: U6, U8, and the working coach route from Plan 2. Likely files: video route/screen, focused integration test, this plan/checklist and `reference.md` as needed. Scope: Medium; split if necessary.

## Checkpoint C — Complete

- [ ] UI/video acceptance and the real Continue destination are verified on each selected platform.
- [ ] No enabled dead controls, persisted signed URLs, clinical dataset changes, or unrelated API migrations.
- [ ] Review the completed behavior and recorded evidence with the user before any separately requested release work.
