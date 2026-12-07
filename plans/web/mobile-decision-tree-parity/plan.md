# Web assessment parity with mobile

Date: 2026-12-07

Status: Web implementation complete on `refactor/web-decision-tree-ui`; automated and browser checks recorded in `reference.md`. Native paired visual acceptance remains unverified.

## Objective and scope

Make the website assessment reproduce the current mobile assessment's styling, layout, illustrations, copy, controls, step order, navigation, saved progress, loading states, errors, and results. Mobile is the reference implementation. The backend remains responsible for clinical branching and scoring.

This plan follows the executable source, not the root documentation's outdated Next.js description: the website uses Vite, React, TypeScript, and Vitest. Its current endpoint is `/api/decision-tree`, not separate versioned web/mobile endpoints. Preserve that working contract.

Deliverables requested in this planning pass:

- A complete implementation plan and ordered task checklist in this directory.
- Byte-identical copies of the mobile assessment illustrations in `web/public/assets`.
- Font files and their licenses copied alongside the illustrations to support matching typography.

The remaining tasks are implementation work. No claim of rendered parity is made by this plan or the asset copies.

## Reference and boundaries

Primary references, relative to the repository root:

| Concern | Mobile reference | Web destination |
| --- | --- | --- |
| Screen composition, copy, styles, controls | `mobile/src/app/index.tsx` | `web/src/App.tsx`, assessment components and CSS |
| Session transitions, retries, back, resume verification | `mobile/src/features/assessment/useAssessment.ts` | `web/src/features/assessment/useAssessment.ts` |
| Initial region picker | `mobile/src/features/assessment/body-map/RegionPicker.tsx` | Web region picker component |
| Anatomical positions and image crop | `mobile/src/features/assessment/body-map/BodyFigure.tsx` | Web SVG body figure component |
| Movement illustration lookup | `mobile/src/features/assessment/Illustrations.tsx` | Web movement image manifest/component |
| Questionnaire text and answer records | `mobile/src/features/assessment/questionnaires.ts`, `records.ts` | Equivalent web assessment modules |
| Snapshot validation and storage semantics | `mobile/src/storage/repository.ts` | Web browser repository adapter |
| API types and validation | `mobile/src/api/contracts.ts`, `generated.ts`, `validation.ts` | Web API modules generated from the same OpenAPI schema |
| Behavioral evidence | `mobile/tests/assessment/`, `mobile/tests/storage/`, `mobile/tests/api/` | Focused web parity tests |

Use the mobile working-tree source at implementation kickoff and record its revision plus hashes of the reference files. The inspected HEAD is `04a9078f914788cf07f0a196537f62a89c73fcd1`; HEAD alone does not describe uncommitted work. Reconcile mobile changes before updating reference screenshots.

Do not modify any `data/layer*.json` or regional layer JSON. Do not alter clinical thresholds, routes, backend services, mobile behavior, deployment configuration, or unrelated changes already present in the workspace. No cross-service runtime imports. No TypeScript `any` or Python `typing.Any`.

## Definition of identical experience

- Given the same backend version and choices, both clients send equivalent decision requests and visit the same nodes in the same order.
- Each node displays the same visible text, field order, options, illustration, action placement, validation, and feedback as mobile.
- At equivalent content widths, use the same fonts, sizes, spacing, colors, borders, corner radii, illustration crop, and control geometry.
- On desktop, keep the same centered single-column content with a 720 px maximum width. Do not introduce a desktop-only navigation bar, diagram panel, multi-column form, or enlarged title.
- Browser adaptations preserve the experience: keyboard operation, visible focus, browser storage, semantic HTML, safe-area CSS, and an accessible confirmation dialog.
- Native operating-system chrome, native alert appearance, and cross-platform text antialiasing are outside pixel identity. Compare the assessment content area; make the web confirmation dialog visually consistent with mobile controls.
- All states count: initial load, resume, incomplete answer, submitting, request failure, storage failure, results, insufficient evidence, and restart cancellation.

## Concrete screen contract

| Screen/state | Required web behavior |
| --- | --- |
| Shell | White background, mobile brand placement and size, top-right Start Over on nonterminal screens, phase label above title. Remove the existing website-only header subtitle and top Back placement. |
| Initial body map `0100` | Male selected by default; Male/Female selector; front image only; enabled shoulder/elbow/wrist markers on both anatomical sides; selected-region message; explicit Continue disabled until selected. No front/back tabs. |
| Initial selection | Store `sex`, `affectedSide`, and `bodyMapProfile` in the draft before advancing with the region value. Preserve them through intermediate body-map steps into profile `0200`. |
| Detailed body maps | Render hotspot labels as vertically stacked buttons, matching mobile. Do not retain the website-only shoulder diagram. |
| Patient profile | Hide sex/side fields only when valid values came from the picker. Keep those values in the submitted profile and answer records. Filter dominant-hand `one_of_them`. Hide health-history helper text. Required answers gate Continue; `none` remains exclusive. |
| Screening | Same option order and checkbox appearance; patient text after options except the mobile exclusions `E100`, `E110`, `E120`. Primary label is None of these without selections and Continue with selections. Back sits in the bottom action row. |
| Question and self-test | Title, question, instructions, safety cue, illustration when mapped, then answer buttons in that order. Preserve instruction line breaks. Do not display an extra image-description caption. |
| Router/context evaluation | Render returned question/options as mobile does. With no options, display This step is unavailable. Please restart. and Start Over. Do not invent automatic transitions. |
| FABQ | Same 16 statements, including arm in items 3 and 11; values 0–6; same explanatory copy, selected state, accessible labels, and disabled Continue until complete. |
| QuickDASH | Same 11 statements and per-item label groups; values 1–5; labels displayed as value — label; wrapping layout follows mobile rather than the current web two/five-column cards. |
| Diagnosis with handoff | Same patient title, diagnosis text, next steps, Back and Continue Assessment. Continue uses the backend handoff. |
| Terminal diagnosis | Same visible result content and Back/Start Over placement. Remove the website-only clinical-details disclosure from the assessment presentation; retain the API fields in types. |
| Recommendations | Show only for non-handoff diagnoses `4810`, `4820`, `4910`, matching mobile. Same button, retry text, insufficient-evidence text, exercise order, names, sets/reps formatting, and heading position. |
| Info | Same Coming soon label, patient title/text, Back when history exists, and Start Over. |
| Resume | Same saved-assessment prompt; Resume or View results as appropriate, plus Start new with confirmation. Saved progress includes draft, history, answer records, questionnaires, and plan. |
| Error and loading | Same messages and Retry/Retry saving/Discard actions. Selected action shows a spinner; other actions cannot send duplicate requests. Initial spinner appears only during initial loading without a node. |

### Existing mobile limitations to preserve transparently

The request makes mobile the baseline. Its initial picker permits left or right only, hides the later side question after selection, and therefore does not expose Both sides during normal intake. The dominant-hand one_of_them option is also hidden. Match these choices for parity; do not silently redesign intake or change clinical data in a web-only task. Any future bilateral-intake correction must update both clients together.

Mobile phase labels use numeric node-ID checks and shoulder-specific copy in some questionnaire titles. Record those outputs for elbow/wrist cases instead of independently correcting website copy or phase classification.

Mobile's profile draft is restored on Back; questionnaire and screening drafts are reset according to its controller. Match actual behavior rather than assuming every previous answer is preselected. Initial picker-local selection also follows the mobile component lifecycle. Persisting clinical steps does not make new step advancement available offline.

## Visual contract

Translate the values from mobile styles into scoped web CSS variables. Do not apply the existing global pill radius to every assessment control.

| Element | Baseline |
| --- | --- |
| Content | 720 px maximum width, 22 px content padding, white background |
| Content/section gaps | 16 px content gap, 14 px section gap, 12 px action gap; profile/question sections add 20 px top spacing |
| Brand | Noto Sans SemiBold, 20 px, `#203e2e`, 20 px bottom margin |
| Title | Playfair Display variable, 30 px, weight 500, `#171717` |
| Body | Noto Sans Regular, 16 px, 24 px line height, `#26382c` |
| Question/field label | Noto Sans SemiBold, 17 px, same hierarchy as mobile |
| Phase label | `#568873`; retain exact mobile capitalization |
| Buttons | Minimum height 54 px, 15 px padding, 20 px radius, border `#dce2dd` |
| Primary action | `#203e2e` background, white text |
| Profile choices | `#f2f2f2` background, no border, 25 px horizontal padding, 15 px circular indicator |
| Selected choice | `#edf5ef` background with `#43765b` border where used by mobile |
| Rating controls | Minimum 48 px width/height, 8 px vertical and 18 px horizontal padding, 20 px radius, 8 px gap |
| QuickDASH wrapping | Mobile's 30% flex basis with growth; no desktop-only five-column redesign |
| Selected ratings | FABQ `#203e2e`, QuickDASH `#171717`, white text |
| Back | Transparent background, `#171717` outline, arrow and text, bottom action placement |
| Start Over | Same subdued treatment and native-equivalent confirmation semantics |
| Disabled/pressed | Mobile opacity and active-action loading treatment; browser focus ring remains visible |
| Movement image | Width 100%, maximum width 560 px, height 220 px, contain without distortion |
| Body figure | SVG height 310 px; retain reference viewBox, image placement/crop, anatomical coordinates and marker sizes |

Use the copied font binaries through `@font-face`, with regular/semibold weight mapping and the variable title font. Verify the fonts load before screenshot capture. Browser line-height and text metrics must be measured against mobile captures; source styles alone do not prove visual identity.

Use `env(safe-area-inset-*)` where needed on mobile browsers. Test at 320, 390, 430, 768, 1024, and 1440 px widths, at 200% zoom, and with long real clinical text. Keep the same hierarchy and avoid horizontal overflow.

## Assets copied in this pass

Preserve folder names and filenames under `web/public/assets`:

| Source directory | Destination | Files |
| --- | --- | ---: |
| `mobile/assets/body-map` | `web/public/assets/body-map` | 4 |
| `mobile/assets/shoulder` | `web/public/assets/shoulder` | 11 |
| `mobile/assets/elbow` | `web/public/assets/elbow` | 11 |
| `mobile/assets/wrist` | `web/public/assets/wrist` | 10 |
| `mobile/assets/fonts` | `web/public/assets/fonts` | 5 |

Total: 36 illustrations and 5 font/license files, 22,376,443 bytes. Source/destination SHA-256 equality was verified for all 41 files. Native launcher and splash assets are not part of the assessment.

### Illustration resolution

Copying images does not wire them to nodes. Implement an explicit typed lookup matching all 32 entries in mobile's `movementImages` map. That map is keyed by `media.alt`, including special test titles, while data `media.asset` paths do not necessarily match the copied filenames. A web implementation that resolves only `media.asset` will still show the wrong image or no image.

Map each mobile relative asset to `/assets/<region>/<filename>` without editing clinical JSON. Preserve capitalization, `.jpg`/`.jpeg`, and accessible descriptions. Unknown mappings render no illustration, matching mobile; instructions and safety text remain visible. Unexpected load failures must not substitute another test's image. Keep the four body figures, including back views, copied even though the current picker only exposes the front view.

Do not recompress or replace originals during parity implementation. The current asset set is approximately 22.4 MB; request only the active illustration rather than importing/preloading every image. The current `SelfTestStep.tsx` uses an eager glob over every public file: the verification build emits hashed duplicates alongside the public copies. Remove that glob when introducing the explicit URL manifest in T08, and verify that production output no longer contains duplicate illustration/font copies caused by that glob. Future image optimization must retain the original source and be reviewed on both clients.

## Implementation architecture

1. Keep Vite and semantic React DOM. Do not add React Native Web, replace the website with an Expo export, or migrate frameworks to achieve parity.
2. Reduce `App.tsx` to composition of assessment state, shell, node renderer, and status/dialog components. Separate components by node family, with common action/choice/rating controls.
3. Generate web API types from the same backend OpenAPI snapshot as mobile. Add response validation equivalent to mobile instead of relying on unchecked type assertions. Preserve the website's same-origin `/api` default and `VITE_API_BASE_URL` override.
4. Port the assessment controller's semantics into web-owned modules, without importing mobile source at runtime. Use equivalent request/record shapes, snapshot versioning, draft reset rules, history, replay verification, request revisions, pending guards, and retries.
5. Use a small browser repository adapter backed by IndexedDB for the single current snapshot. It must expose the same load/save/delete/discard behavior, serialize writes, validate snapshots, reject another API origin, and report failures without losing the live in-memory assessment. This replaces SQLite only at the platform boundary; no account or cross-device sync is implied.
6. Validate restored paths against the backend before advancing or generating recommendations, as mobile does. A failed replay keeps saved progress available with Retry or Start Over.
7. Browser Back consumes assessment history when available. Direct-entry navigation must not trap the user or fabricate a previous step. Keep native tab-close behavior; do not add leave-page prompts absent from mobile.
8. Use an accessible modal for restart/discard confirmation, matching mobile wording and cancel/destructive outcomes. Restore focus after cancellation. Keep keyboard and screen-reader support through native form controls and SVG-accessible actions.
9. Prevent future drift with checks for asset hashes, questionnaire text/order/scales, illustration mappings, and equivalent decision fixtures. Keep tests independent enough to detect a wrongly copied behavior; do not compare two copies of the same implementation function.

## Ordered delivery and dependencies

Detailed tasks, acceptance criteria, files, and verification are in [todo.md](todo.md).

| Phase | Tasks | Outcome |
| --- | --- | --- |
| Completed preparation | T00 | Original assets and fonts available in public output |
| Baseline and foundations | T01–T04 | Reference fixtures, typed API, controller, initial shell |
| Intake parity | T05–T07 | Body selection, profile, safety screening |
| Assessment parity | T08–T10 | Questions/self-tests, routers, questionnaires |
| Completion and recovery | T11–T13 | Results, persistence, navigation/retry/dialog states |
| Evidence and maintenance | T14–T16 | Branch coverage, visual verification, drift prevention |

Dependency order: T01 establishes the reference; T02 precedes T03; T03 and T04 precede intake screens; T05 precedes T06; T08 precedes the remaining node families; T11 precedes full snapshot persistence; T12 precedes complete resume/retry navigation; finish behavior tests before capturing final visual baselines.

Each task should leave a usable application. Land focused changes rather than replacing the entire assessment in one edit. Checkpoints occur after each group of two or three tasks. Existing uncommitted backend work must remain separate.

## Verification matrix

| Dimension | Required evidence |
| --- | --- |
| Clinical path parity | Replay identical shoulder/elbow/wrist answer sequences against the same backend; compare ordered node IDs, context, questionnaire scores and terminal results |
| Safety branches | No flags, selected flags/referral exits, and region-specific screens including E100/E110/E120 |
| Node coverage | Every returned node type; diagnosis with/without handoff; info; router with/without options |
| Intake | Male/female, left/right across all enabled regions; anatomical side correctness; profile carry-forward and Back |
| Questionnaires | FABQ 0 and 6 boundaries, QuickDASH 1 and 5 boundaries, incomplete state and correct records |
| Illustrations | All 32 movement mappings, four copied figures, unknown alt behavior, aspect ratio, no caption, correct accessibility text |
| Persistence | Reload on profile/question/questionnaire/results; partial drafts; save/load/delete failure; corrupt/version/API-origin mismatch; changed backend path |
| Request lifecycle | Timeout, offline failure, repeated click, Back/restart during a request, retry of original payload, stale response and failed replay |
| Recommendations | All three eligible IDs, ineligible diagnosis, ready, empty/insufficient evidence, failure/retry, saved plan |
| Presentation | Paired content screenshots for all node families and interaction states, narrow and wide viewports, matching fonts and geometry |
| Accessibility | Complete keyboard path, logical focus, grouped radio/checkbox semantics, live loading/errors, modal focus, zoom/reflow, accessible SVG markers |
| Delivery | Focused tests, web lint, TypeScript/build; deployed preview resolves copied image/font URLs with no missing assets |

Run website commands from `web`: `bun run test --run`, `bun run lint`, and `bun run build`. Use the configured runtime if Bun is unavailable; do not install or upgrade dependencies merely to verify a static asset copy. Build includes TypeScript checking. Add focused test file names during each task. Mobile checks are required only if implementation intentionally changes mobile files; this plan does not require those changes.

For visual review, capture the actual mobile assessment and web content with the same backend fixtures, content width, font readiness, and state. Use an Android emulator or iOS simulator when available. If no native runtime is available, record that limitation and leave cross-platform visual acceptance incomplete; do not replace runtime evidence with source inspection. Automated web screenshots can prevent later drift but cannot independently prove a match to native rendering.

Accept no incorrect image, missing/extra step, different option, different primary action, or different request payload. At equivalent viewports, investigate layout/illustration bounds differing by more than 2 CSS px. Cross-platform font antialiasing differences may be documented after comparison; do not hide broad layout changes with a permissive screenshot threshold.

## Risks and decisions

| Risk | Handling |
| --- | --- |
| Mobile evolves while web work is underway | Capture reference source hashes and reconcile deliberate changes before updating parity baselines |
| Alt-text-keyed media mapping is fragile | Exact mapping tests and file hash checks; a later shared stable media-ID contract is separate work |
| Browser font metrics differ from native | Use identical binaries and weights, paired screenshots, measured line wraps and spacing |
| Incorrect left/right interpretation on the front figure | Port anatomical side logic and test each marker rather than mirroring visual labels by guesswork |
| Storage unavailable or full | Preserve live session, display matching save failure, retry safely; no silent successful-save claim |
| Existing mobile limitations become web regressions | Document left/right-only intake and other baseline quirks; future improvements must change both clients together |
| Existing web-only information is still displayed | Verify normal result screens match mobile, while retaining response fields and backend data |
| Asset payload slows first render | Load only the active illustration and required fonts; keep byte-identical copies for this request |
| Existing workspace contains concurrent edits | Stage/review only parity files; do not modify or revert backend, reports, or scripts from other work |

## Verification of this planning pass

- All 41 destination files match their mobile sources by SHA-256.
- All 41 original-path files also appear byte-identically in the production build output.
- TypeScript project build and Vite production build pass using the bundled Node runtime.
- Web lint completes with one existing Fast Refresh export warning in `web/components/ui/button.tsx:55`; no lint error.
- Plan structure check confirms 17 tasks with descriptions, acceptance criteria, dependencies, scope, files and verification, plus five intermediate checkpoints.
- `git diff --check` passes. No web UI source or clinical dataset was changed during this pass.
- Actual mobile/web visual comparison remains T01/T15; the builds and copies do not prove visual parity.

## Completion criteria

The work is complete only when T01–T16 satisfy their acceptance criteria, every current node family matches the mobile reference, asset copies are connected to correct nodes, resume/retry/restart work, and paired runtime evidence supports the layout and styling claims. Planning and asset copying alone do not complete web parity.
