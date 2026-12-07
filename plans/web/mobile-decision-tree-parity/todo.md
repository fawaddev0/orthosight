# Web/mobile assessment parity checklist

Use [plan.md](plan.md) for the screen contract, source references, styling values, scope, and verification matrix. Proposed file paths below can be adjusted to existing conventions; keep each implementation task focused on roughly five files or fewer. Do not mark implementation tasks complete on source inspection alone. See [reference.md](reference.md) for actual evidence and remaining native acceptance limits.

## T00 — Copy assessment assets and fonts

**Description:** Copy the original mobile illustration folders and font/license folder into `web/public/assets`, preserving filenames and bytes.

**Acceptance criteria:**
- [x] Copy 4 body figures and 32 movement illustrations.
- [x] Copy 3 font files and 2 license files.
- [x] Verify SHA-256 equality for all 41 copies; no conflicting destination was overwritten.

**Verification:** All 41 source/destination hashes passed for both `web/public/assets` and production output. TypeScript and Vite production build passed. Lint completed with one existing Fast Refresh export warning. Preview URL checks remain T16. Illustration wiring is T05/T08, not part of this task.

**Dependencies:** None. **Scope:** Asset-only preparation across five folders.

**Files:** `web/public/assets/{body-map,shoulder,elbow,wrist,fonts}/`.

## T01 — Freeze the reference and parity cases

**Description:** Capture current mobile behavior as a reviewable reference before changing the website.

**Acceptance criteria:**
- [ ] Record mobile source hashes, app/backend revisions, viewport/content widths, and screenshots for intake, profile and self-test.
- [ ] Create typed web fixtures for all node families and shoulder/elbow/wrist paths, including safety exits and handoffs.
- [ ] Record baseline limitations from the plan, so test expectations do not silently redesign mobile behavior.

**Verification:** Inspect fixtures against backend responses and mobile tests; capture actual native screens. Keep missing runtime evidence explicitly incomplete.

**Dependencies:** None. **Scope:** Medium.

**Files:** `plans/web/mobile-decision-tree-parity/reference.md`, `web/src/test/fixtures/assessment-cases.json`, `web/src/test/fixtures/openapi.json`, reference screenshots directory.

## T02 — Align the web API contract

**Description:** Give the web client the same typed requests, responses, response validation, and endpoint behavior as mobile.

**Acceptance criteria:**
- [x] Generate types from the same OpenAPI schema and define explicit node/request/plan aliases without untyped data.
- [x] Validate decision/plan responses and use the existing same-origin API default plus VITE override and 35-second timeout.
- [x] Preserve equivalent payload keys, questionnaire records, errors and cancellation behavior without changing the backend.

**Verification:** Focused client tests for equivalent payloads, malformed responses, HTTP errors, timeout/cancellation; web lint/build.

**Dependencies:** T01. **Scope:** Medium.

**Files:** `web/src/api/{generated,contracts,validation,client}.ts`, `web/src/api/client.test.ts`.

## T03 — Port assessment transitions

**Description:** Replace scattered App state with a web controller whose step, draft, history and answer-record behavior matches mobile.

**Acceptance criteria:**
- [x] Start, advance, handoff, Back and retry produce the same state and recorded answers for fixture sequences.
- [x] Carry picker sex/side into profile correctly; restore profile drafts and reset other drafts exactly as mobile does.
- [x] Guard concurrent requests and stale responses; preserve errors and submitted payload for retry.

**Verification:** Controller tests compare observable transitions and API calls against independent fixture expectations; web lint/build.

**Dependencies:** T02. **Scope:** Medium.

**Files:** `web/src/features/assessment/{useAssessment,records,session}.ts`, `web/src/features/assessment/controller.test.tsx`, `web/src/App.tsx`.

### Checkpoint A — Foundations

- [x] API and transition tests pass; existing web tests still pass or are updated for deliberate mobile parity changes.
- [x] Build and lint pass; old UI remains usable while screens are migrated.

## T04 — Match the shell and shared controls

**Description:** Establish mobile typography, content geometry, brand, phase label and common action/choice styling in the web assessment.

**Acceptance criteria:**
- [x] Load copied fonts with correct weights and apply the plan's measured dimensions, colors and spacing.
- [x] Match brand/title placement and top Start Over; remove website-only shell elements and heading enlargement.
- [x] Match primary, Back, choice, selected, disabled, pressed and busy controls with keyboard-visible focus.

**Verification:** Render first intake screen at 390 px and 1440 px; inspect font loading and dimensions; focused control tests, lint/build.

**Dependencies:** T00, T01, T03. **Scope:** Medium.

**Files:** `web/src/features/assessment/AssessmentShell.tsx`, `web/src/features/assessment/AssessmentButton.tsx`, `web/src/App.tsx`, `web/src/App.css`, `web/src/index.css`.

## T05 — Match the initial body picker

**Description:** Replace the initial web SVG silhouette with mobile's illustrated figure, anatomical markers, sex selector and explicit Continue.

**Acceptance criteria:**
- [x] Male/front default, female switch, enabled regions, selected message and disabled-until-selected Continue match mobile.
- [x] Copy image crop/viewBox/marker coordinates and side calculation; preserve anatomical left/right across all markers.
- [x] Save sex/side before advancing and support keyboard/screen-reader selection without adding extra visible controls.

**Verification:** Tests select both sides of shoulder/elbow/wrist for each figure; check disabled/busy state; compare paired screenshots.

**Dependencies:** T03, T04. **Scope:** Medium.

**Files:** `web/src/features/assessment/body-map/{RegionPicker,BodyFigure}.tsx`, `web/src/features/assessment/body-map/body-figure.test.tsx`, `web/src/components/BodyMapStep.tsx`, `web/src/App.css`.

## T06 — Match detailed location and profile intake

**Description:** Match the mobile location buttons and profile controls, including picker values and intentionally hidden options.

**Acceptance criteria:**
- [x] Detailed location steps use mobile button order without the current website shoulder diagram.
- [x] Valid picker sex/side are hidden from the form but submitted and recorded; dominantHand one_of_them and healthHistory helper text follow mobile.
- [x] Required selection, exclusive none, profile Back restoration and bottom action row match mobile.

**Verification:** Adapt profile tests for carry-forward, missing/invalid picker values, required fields, exclusivity, Back and exact payload; compare intake screenshots.

**Dependencies:** T05. **Scope:** Medium.

**Files:** `web/src/components/BodyMapStep.tsx`, `web/src/components/PatientProfileStep.tsx`, `web/src/components/PatientProfileStep.test.tsx`, `web/src/App.tsx`, `web/src/App.css`.

### Checkpoint B — Intake

- [x] All three regions can advance through location and profile without losing sex/side or changing node order.
- [ ] Narrow/wide intake screenshots match the reference; focused tests, lint and build pass.

## T07 — Match safety screening

**Description:** Render screening text, choices and actions in the exact mobile order.

**Acceptance criteria:**
- [x] Match red-flag text/order, choice appearance and patient-text exclusions E100/E110/E120.
- [x] Match None of these/Continue labels and bottom Back/primary action row.
- [x] Empty or selected flags send equivalent payloads and preserve referral exits from the backend.

**Verification:** Screening tests cover zero/multiple flags and excluded text; replay safety fixtures and compare screens.

**Dependencies:** T03, T04, T06. **Scope:** Medium.

**Files:** `web/src/features/assessment/ScreeningStep.tsx`, `web/src/features/assessment/screening.test.tsx`, `web/src/App.tsx`, `web/src/App.css`.

## T08 — Match questions and self-test illustrations

**Description:** Reproduce mobile's instruction ordering and exact illustration lookup for all regions.

**Acceptance criteria:**
- [x] Title, question, instructions, safety cue, image and answers appear in mobile order with preserved line breaks.
- [x] All 32 mobile alt-to-file mappings resolve to copied originals; contain images within 560 by 220 px bounds without visible alt captions.
- [x] Unknown media shows no illustration; correct instructions remain, and image accessibility text matches mobile. Replace the eager public-file glob so the build no longer emits duplicate public assets through that import.

**Verification:** Parameterized mapping tests cover every mapped and unknown alt; assert order and dimensions; compare representative shoulder/elbow/wrist screens.

**Dependencies:** T00, T04, T07. **Scope:** Medium.

**Files:** `web/src/features/assessment/illustrations.ts`, `web/src/features/assessment/Movement.tsx`, `web/src/components/SelfTestStep.tsx`, `web/src/features/assessment/illustrations.test.tsx`, `web/src/App.tsx`.

## T09 — Match router and unavailable states

**Description:** Match explicit router/context options and the mobile unavailable-step recovery state.

**Acceptance criteria:**
- [x] Render optional question/options in the same order and style; no new automatic advancement.
- [x] Missing options show the same unavailable message and restart action.
- [x] Match Back placement and prevent actions while busy.

**Verification:** Router fixtures cover options/no options, Back and busy state; focused render tests and build.

**Dependencies:** T03, T04, T08. **Scope:** Small.

**Files:** `web/src/features/assessment/RoutingStep.tsx`, `web/src/features/assessment/routing.test.tsx`, `web/src/App.tsx`.

### Checkpoint C — Movement and safety

- [x] No incorrect illustration or missing safety text across all movement mappings and screening cases.
- [x] Router states, safety exits, instructions and action placement match mobile; tests/lint/build pass.

## T10 — Match FABQ and QuickDASH

**Description:** Replace website questionnaire styling and duplicate text with the mobile questionnaire contract.

**Acceptance criteria:**
- [x] Match statements, headings, instructions and per-item labels, including FABQ arm wording and classification fallback only when questionnaireId is absent.
- [x] Match 0–6/1–5 values, required completion, rating wrapping, labels, selected colors and action row.
- [x] Send and record the same questionnaire payloads in the same order without changing scoring.

**Verification:** Tests cover every statement and scale, endpoints, incomplete submission, contradictory ID/fallback fixture, records and Back reset behavior; screenshots.

**Dependencies:** T03, T04, T09. **Scope:** Medium.

**Files:** `web/src/features/assessment/questionnaires.ts`, `web/src/features/assessment/QuestionnaireStep.tsx`, `web/src/components/QuickDashQuestionnaire.tsx`, `web/src/features/assessment/questionnaires.test.tsx`, `web/src/App.tsx`.

## T11 — Match results and recommendations

**Description:** Reproduce diagnosis, handoff, info and exercise recommendation screens with mobile's visible content and actions.

**Acceptance criteria:**
- [x] Match titles, diagnosis/next-step order and Back/Continue Assessment/Start Over; remove the web-only clinical disclosure from normal presentation.
- [x] Match exercise eligibility, heading/button labels, insufficient evidence, retry and names/sets/reps formatting.
- [x] Keep handoff/recommendation payloads equivalent and retain clinical fields in the API contract.

**Verification:** Tests cover all three eligible IDs, ineligible results, handoff, info, ready/insufficient/failure plans and dosage combinations; paired result screenshots.

**Dependencies:** T03, T04, T10. **Scope:** Medium.

**Files:** `web/src/features/assessment/ResultStep.tsx`, `web/src/features/assessment/ExerciseList.tsx`, `web/src/features/assessment/results.test.tsx`, `web/src/features/assessment/useAssessment.ts`, `web/src/App.tsx`.

## T12 — Match save and resume

**Description:** Add browser persistence with mobile-equivalent snapshot semantics and validation.

**Acceptance criteria:**
- [x] Save complete snapshots and drafts through an ordered IndexedDB adapter; load and validate version, origin, nodes, records and plan.
- [x] Match Resume/View results/Start new prompt and replay saved paths before progression or recommendations.
- [x] Match save/load/delete failure, corrupt snapshot, incompatible origin/version and discard recovery while preserving the live session when possible.

**Verification:** Repository/controller tests simulate reloads, ordered writes, failure injection, failed replay, backend changes and saved results; manual refresh/resume check.

**Dependencies:** T03, T11. **Scope:** Medium.

**Files:** `web/src/storage/repository.ts`, `web/src/storage/repository.test.ts`, `web/src/features/assessment/useAssessment.ts`, `web/src/features/assessment/ResumePrompt.tsx`, `web/src/App.tsx`.

### Checkpoint D — Complete assessment

- [ ] Complete and resume representative shoulder/elbow/wrist paths, including questionnaires and terminal results.
- [ ] Recommendations and persistence failure states behave like mobile; tests/lint/build pass.

## T13 — Match navigation, confirmation and request feedback

**Description:** Finish lifecycle details across the browser and assessment UI.

**Acceptance criteria:**
- [x] Start Over/discard dialogs match copy and outcomes, support keyboard/focus restoration, and leave progress unchanged on cancel.
- [x] Browser Back uses available assessment history without trapping direct-entry users; in-app Back matches mobile restoration.
- [x] Retry, retry saving, active-action spinner, initial loader, timeout, double-click and stale-response handling match the reference.

**Verification:** Integration tests cancel/restart during pending work, retry original submissions and trigger storage errors; browser Back and dialog keyboard checks.

**Dependencies:** T12. **Scope:** Medium.

**Files:** `web/src/features/assessment/ConfirmationDialog.tsx`, `web/src/features/assessment/useAssessmentNavigation.ts`, `web/src/features/assessment/lifecycle.test.tsx`, `web/src/features/assessment/useAssessment.ts`, `web/src/App.tsx`.

## T14 — Verify complete path and content parity

**Description:** Add integration evidence that the web experience matches mobile beyond individually rendered components.

**Acceptance criteria:**
- [ ] Replay equivalent answer sequences across shoulder/elbow/wrist, comparing node IDs, contexts, scores, records and outcomes.
- [ ] Exercise every node family and error/recovery branch in the plan's verification matrix.
- [x] Update existing web tests for intentional parity changes without deleting coverage for working behavior.

**Verification:** Run focused parity integration tests plus the full web test suite, lint and build; inspect network payloads against the same backend version.

**Dependencies:** T13. **Scope:** Medium.

**Files:** `web/src/test/assessment-parity.test.tsx`, `web/src/test/fixtures/assessment-cases.json`, `web/src/test/setup.ts`, `plans/web/mobile-decision-tree-parity/reference.md`.

## T15 — Verify responsive, visual and accessible parity

**Description:** Compare actual runtime screens and resolve remaining presentation differences.

**Acceptance criteria:**
- [ ] Compare every node family plus selected/busy/error/resume/dialog states at equivalent widths; investigate geometry differences above 2 CSS px.
- [ ] Verify 320/390/430/768/1024/1440 px widths, 200% zoom, fonts, crop, wrapping and no horizontal overflow.
- [ ] Complete keyboard/screen-reader/focus checks, including SVG markers, questionnaire groups, live errors and modal behavior.

**Verification:** Capture paired native/web screenshots with loaded fonts; inspect console/network; use real browser checks and accessibility audit. Record native-runtime unavailability as an unpassed criterion.

**Dependencies:** T14. **Scope:** Medium; split per node family if fixes exceed five files.

**Files:** `web/src/App.css`, `web/src/index.css`, affected assessment components, reference screenshots, `plans/web/mobile-decision-tree-parity/reference.md`.

### Checkpoint E — Experience acceptance

- [ ] All content/action/asset differences are resolved or explicitly documented platform-rendering differences.
- [ ] Paired runtime evidence supports parity; no source-only visual acceptance.
- [ ] Full web tests, lint and build pass after final styling changes.

## T16 — Prevent drift and verify production assets

**Description:** Make future mobile/web divergence detectable and document the maintenance process.

**Acceptance criteria:**
- [x] Add a reproducible asset sync/check command with hash equality and explicit conflicting-copy handling; check text/order/scales and media mapping parity.
- [x] Verify every copied file in built output and active image/font URLs in a preview, with no eager loading of the entire illustration set.
- [x] Document how to update both experiences, rerun parity checks and refresh reviewed screenshots; mark this checklist using actual evidence.

**Verification:** Make a controlled temporary mismatch to confirm the checker fails, restore it, then run checks/tests/lint/build; inspect final diff for unrelated changes and immutable data edits.

**Dependencies:** T00, T15. **Scope:** Medium.

**Files:** `web/scripts/check-assessment-parity.mjs`, `web/package.json`, `web/README.md`, `plans/web/mobile-decision-tree-parity/reference.md`, this checklist.

### Final acceptance

- [ ] Every implementation task has evidence and passes its criteria.
- [x] No clinical dataset or unrelated workspace change is included.
- [ ] Both clients show the same steps, illustrations, layout, styling and user-visible behavior for the recorded backend/reference version.

## Implementation evidence (2026-12-07)

The branch implements T02–T13 and T16 behavior, with 319 passing tests, TypeScript/build success, the existing lint warning only, 60 real-browser responsive cases and original/production asset hash checks. All 262 API nodes render in focused tests. The source hashes and browser screenshots are recorded in this directory.

T01 native captures, T14 full cross-client clinical journeys, and T15 paired native geometry/screen-reader/200% zoom acceptance remain incomplete. Several task criteria combine code behavior with native screenshot acceptance; checked behavior does not imply those outstanding runtime criteria passed. See `reference.md` for the Android emulator limitation and the baseline router stop. Final acceptance remains unchecked intentionally.
