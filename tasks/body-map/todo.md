# Body-map intake task checklist

Plan: [plan.md](./plan.md). Status: planning only. All implementation tasks remain open.

Paths are relative to `/home/fawad/projects/orthosight`. Preserve the unrelated working-tree changes listed in the plan. Write focused behavior tests before changing behavior; keep each slice independently verifiable.

## T01 — Establish the canonical intake contract

Files:
- New `contracts/body-map/intake-cases.json`.
- New `backend/tests/test_body_map_contract.py`.

Dependencies: none. Scope: small.

- [x] Enumerate all 16 existing region/subregion pairs, expected real edges, profile continuation, and left/right/both choices.
- [x] Cover invalid cross-joint pairs and hash all active clinical datasets before/after traversal.
- [x] Verify both engine traversal and the current API against the fixture without production backend edits.

Acceptance: the neutral fixture matches the actual read-only tree, including shoulder, elbow, and wrist. API execution does not require external RAG calls.

Verification: from `backend/`, run focused `pytest tests/test_body_map_contract.py tests/test_api_tree.py -v` and Ruff on the new test, using `uv run` and the cache setting in the plan.

## T02 — Verify and pin the native figure package

Files:
- Modify `mobile/package.json`.
- Modify `mobile/bun.lock`.
- New `mobile/src/features/assessment/body-map/BodyFigure.tsx`.
- New `tasks/body-map/verification.md`.
- Temporary `mobile/src/app/body-map-preview.tsx` for native runtime inspection; remove after its final preview use in T04.

Dependencies: T01. Scope: medium.

- [x] Inspect the published native package and pin its verified version using the Expo installer.
- [ ] Render its figure in the existing toolchain and verify real callbacks/front/back behavior.
- [ ] Record anatomical-side orientation, fixed model/viewBox, package version, and license evidence.

Acceptance: real package renders with no type suppression, SVG replacement, or unrelated native changes. Orientation is measured, not assumed.

Verification: mobile lint/typecheck and Expo dependency check; use the named preview for runtime inspection without overwriting existing screen code. Record native availability honestly.

## T03 — Define mobile selection types and mappings

Files:
- New `mobile/src/features/assessment/body-map/types.ts`.
- New `mobile/src/features/assessment/body-map/mapping.ts`.
- New `mobile/tests/assessment/body-map-mapping.test.ts`.

Dependencies: T01–T02. Scope: medium.

- [ ] Implement discriminated canonical pairs, optional patient side, view, draft, and resolution types.
- [ ] Map broad package regions to refinement; resolve precise controls to canonical values; reject unsupported inputs.
- [ ] Test the complete shared contract, disabled regions, missing slug/side, ambiguity, and patient-side normalization.

Acceptance: no broad muscle is silently converted to a more precise joint answer. All 16 values have an explicit route through the UI contract.

Verification: focused mapping tests and mobile typecheck. Test imports of the neutral fixture are test-only; Metro must not require an external runtime workspace package.

## T04 — Add precise mobile shoulder controls

Files:
- New `mobile/src/features/assessment/body-map/geometry.ts`.
- New `mobile/src/features/assessment/body-map/BodyMapStep.tsx`.
- New `mobile/tests/assessment/body-map-screen.test.tsx`.
- Update then remove temporary `mobile/src/app/body-map-preview.tsx` after checking the controlled screen with the real package.

Dependencies: T03. Scope: medium.

- [ ] Add front/back, four shoulder location hotspots, inline enlarged focus, and selected-label feedback.
- [ ] Add deep/all-around and travelling-pain choices plus complete text alternatives in the same screen.
- [ ] Keep draft controlled, selection explicit, Continue gated, and all controls disabled while busy.

Acceptance: all six shoulder values can be selected without a separate region screen. Patient side is optional; visual and text paths agree.

Verification: screen tests, native visual/touch inspection, keyboard/screen-reader alternatives where applicable, narrow/large-text layout check.

## Checkpoint A — Geometry and mapping

- [ ] Native dependency renders correctly with the current SDK.
- [ ] Patient-left/right is correct in both views.
- [ ] Shoulder hotspots and text alternatives resolve to the same canonical values.
- [ ] No clinical JSON or unrelated changes were modified.

Do not begin controller integration until this evidence is available. The available platform evidence and any unverified native platform must be recorded explicitly.

## T05 — Implement and test the mobile compound resolver

Files:
- New `mobile/src/features/assessment/body-map/flow.ts`.
- New `mobile/tests/assessment/body-map-flow.test.ts`.

Dependencies: T03. Scope: small.

- [ ] Inject the existing API function, submit root answer, validate returned detail node, then submit the selected pain value.
- [ ] Return both real edge results and final context without mutating controller state.
- [ ] Reject malformed responses, incompatible tree changes, and failures; expose cancellation/revision boundaries.

Acceptance: requests remain ordinary existing requests, use returned context/node IDs, and cannot fabricate a direct root-to-profile jump.

Verification: focused sequential-request tests with first/second failures, invalid contexts/nodes, and cancellation between requests.

## T06 — Preserve mobile drafts and grouped history

Files:
- Modify `mobile/src/storage/repository.ts`.
- Modify `mobile/tests/storage/snapshot.test.ts`.

Dependencies: T03. Scope: small.

- [ ] Add optional body-map draft and root-history grouping metadata with strict validation.
- [ ] Accept old version-1 snapshots without new fields; reject malformed new fields and invalid node placement.
- [ ] Verify round-trip persistence of view, selection, side hint, and the two real requests.

Acceptance: old assessments remain readable; no database/schema-version migration or partial HTTP transaction is persisted.

Verification: focused snapshot tests and mobile typecheck. Use existing repository persistence tests as regression coverage if queue behavior changes.

## T07 — Connect mobile compound intake to assessment state

Files:
- Modify `mobile/src/features/assessment/useAssessment.ts`.
- Modify `mobile/tests/assessment/controller.test.tsx`.
- Modify `mobile/src/features/assessment/records.ts`.
- Modify `mobile/tests/assessment/records.test.ts`.

Dependencies: T05–T06. Scope: medium.

- [ ] Add selection submission and discriminated retry state; commit only after both requests succeed and record both labels once.
- [ ] Preserve replayable real edges; implement grouped Back and restore the root draft; retain legacy paths.
- [ ] Prefill the side draft and protect commit/retry against restart races, double submissions, save failures, and live-tree verification errors.

Acceptance: no intermediate screen or partial local history appears; replay verifies both existing edges; Retry saving never repeats HTTP calls.

Verification: controller tests for failure/race/back/resume/retry cases and records tests for human labels and no duplicates.

## T08 — Integrate the mobile screen and editable side choices

Files:
- Modify `mobile/src/app/index.tsx`.
- Modify `mobile/tests/assessment/profile-screen.test.tsx`.
- Modify `mobile/tests/assessment/body-map-screen.test.tsx`.

Dependencies: T04, T07. Scope: medium.

- [ ] Replace root text-only intake with the controlled figure and compound action; keep legacy detail-node rendering.
- [ ] Preserve Left/Right/Both, show side prefill when available, and let explicit profile answers override hints.
- [ ] Verify loading, retry, screen-reader alternatives, navigation, and existing exercise UI preservation.

Acceptance: shoulder selection reaches the existing profile; side choices stay required/editable; mobile hardware Back matches visible Back.

Verification: screen/profile/controller tests, mobile lint/typecheck, and a real root-to-profile interaction.

## T09 — Complete mobile elbow and wrist coverage

Files:
- Modify `mobile/src/features/assessment/body-map/geometry.ts`.
- Modify `mobile/src/features/assessment/body-map/BodyMapStep.tsx`.
- Modify `mobile/tests/assessment/body-map-screen.test.tsx`.
- Modify `mobile/tests/assessment/body-map-mapping.test.ts`.

Dependencies: T08. Scope: medium.

- [ ] Add four precise elbow locations and four precise wrist locations using enlarged inline views where necessary.
- [ ] Expose existing elbow/wrist referral wording explicitly and retain palm-side location semantics.
- [ ] Verify all 16 contract choices, both anatomical sides, and unsupported regions without guessed mappings.

Acceptance: every currently enabled joint completes the same combined flow. Small or ambiguous muscle regions use inline refinement/text choices.

Verification: mapping/screen tests and real elbow/wrist tap inspection, including thumb/pinky orientation.

## Checkpoint B — Complete mobile intake

- [ ] All 16 choices, editable side profile, grouped Back, retries, resume/replay, and legacy snapshot tests pass.
- [ ] Lint/typecheck pass; Expo dependency check reports no new incompatibilities.
- [ ] Native runtime evidence covers actual SVG taps; unavailable platform checks are clearly marked.

## T10 — Set up web test tooling

Files:
- Modify `web/package.json`.
- Modify `web/bun.lock`.
- New `web/vitest.config.ts`.
- New `web/src/test/setup.ts`.

Dependencies: T01. Scope: medium.

- [x] Add versions of Vitest, jsdom, and React Testing Library compatible with the installed Vite/React versions.
- [x] Add a test script and DOM assertion/cleanup setup without changing production Vite behavior.
- [x] Confirm focused component tests, existing lint, and production build work.

Acceptance: behavior tests can run before changing web intake. No unused test framework or production dependency is added.

Verification: confirm the runner loads the configuration and setup, then run lint/build. Meaningful mapping/component tests begin in T11/T13; do not add a placeholder test merely to report a pass.

## T11 — Verify web package and implement web mapping

Files:
- Modify `web/package.json`.
- Modify `web/bun.lock`.
- New `web/src/features/body-map/types.ts`.
- New `web/src/features/body-map/mapping.ts`.
- New `web/src/features/body-map/mapping.test.ts`.

Dependencies: T03, T10. Scope: medium.

- [ ] Inspect/pin the published web package; verify React 19 exports and callback types.
- [ ] Implement the same canonical contract with web-specific package-event/side normalization.
- [ ] Cover shared cases, ambiguous events, unsupported regions, and patient-side orientation.

Acceptance: both clients resolve the same canonical answers for equivalent selections; no runtime cross-client imports are introduced.

Verification: mapping tests, lint, and build. Actual rendering/side evidence is completed in T13 before controller integration.

## T12 — Add web API-aligned types and compound resolver

Files:
- Modify `web/src/types.ts`.
- New `web/src/features/body-map/flow.ts`.
- New `web/src/features/body-map/flow.test.ts`.

Dependencies: T11. Scope: medium.

- [ ] Add the response metadata needed for runtime validation and align context with existing boolean/string/list API values.
- [ ] Implement the injected two-edge request helper with the same checks as mobile.
- [ ] Reject partial/malformed results and preserve original context inputs without state mutation.

Acceptance: web uses the existing API contract and returned detail node/continuation; no endpoint or generated-schema change is needed.

Verification: focused flow tests, comparison with existing OpenAPI, lint, and build.

## T13 — Build the combined web intake UI

Files:
- New `web/src/features/body-map/geometry.ts`.
- New `web/src/features/body-map/BodyFigure.tsx`.
- Modify `web/src/components/BodyMapStep.tsx`.
- New `web/src/components/BodyMapStep.test.tsx`.
- Modify `web/src/App.css`.

Temporary inspection scaffolds: `web/body-map-preview.html` and `web/src/body-map-preview.tsx`. Remove both after real-browser geometry/orientation checks; these do not ship.

Dependencies: T09, T11. Scope: medium.

- [ ] Add real package rendering, verified overlays for all supported joints, front/back and inline focus/refinement.
- [ ] Provide complete keyboard/list alternatives, explicit symptom choices, selected labels, and busy/disabled states.
- [ ] Keep legacy detail rendering and verify responsive geometry without DOM hacks or private imports.

Acceptance: all 16 answers remain reachable; precise and text paths agree; anatomical sides match the mobile contract.

Verification: component tests plus real-browser rendering/taps at phone/desktop sizes. Record actual package orientation and overlay evidence before T15.

## T14 — Support editable web profile prefill

Files:
- Modify `web/src/components/PatientProfileStep.tsx`.
- New `web/src/components/PatientProfileStep.test.tsx`.

Dependencies: T10. Scope: small.

- [x] Accept optional initial profile values while keeping all required fields and choices.
- [ ] Prefer explicit submitted context over old hints when returning to a profile.
- [ ] Reset values by node/assessment instance so hints and other profile fields cannot leak across steps or restarts.

Acceptance: left/right prefill is editable to both; absent hint leaves side unanswered; profile values do not leak into the next profile node.

Verification: focused profile tests, lint, and build.

## T15 — Integrate web compound intake and navigation

Files:
- Modify `web/src/App.tsx`.
- New `web/src/App.test.tsx`.

Dependencies: T12–T14. Scope: small.

- [ ] Connect controlled draft/selection to the resolver, record both real answers, and commit the final visible state together.
- [ ] Group intake Back, restore selection, pass side prefill, and implement retry for the compound path.
- [ ] Add pending/revision guards and restart invalidation for new/normal submissions so delayed responses cannot restore obsolete state.

Acceptance: no intermediate detail screen, duplicate history, or stale completion; unrelated recommendation behavior remains intact.

Verification: application tests for complete flow, both failure points, grouped Back, side override, double submit, and restart races; lint/build.

## Checkpoint C — Web/mobile parity

- [ ] Every shared canonical case reaches the same profile/context in both clients.
- [ ] Figure click and text alternative produce equivalent records and routing.
- [ ] Side prefill never bypasses the existing profile field or overrides explicit answers.
- [ ] All changed behavior has focused coverage without modifying clinical datasets.

## T16 — Final runtime verification and handoff

Files:
- Update `tasks/body-map/verification.md`.
- Update `tasks/body-map/plan.md` only if actual filenames/design changed.
- Update `tasks/body-map/todo.md` with actual completion/evidence.

Dependencies: T01–T15. Scope: small; fixes stay in the corresponding task's listed files.

- [ ] Run focused backend contract tests, affected mobile tests plus lint/typecheck, and web tests/lint/build.
- [ ] Inspect real browser and available native platforms for taps, orientation, layout, large text, accessible alternatives, Back, restart, retry, and mobile resume.
- [ ] Confirm clinical hashes/diff, preserve unrelated work, and report exact verified/unverified platforms and package versions.

Acceptance: the complete intake works across all enabled joints in both clients with unchanged clinical routing. No deployment, commit, or publishing is implied.

Verification:

```bash
# backend/
UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run pytest tests/test_body_map_contract.py tests/test_api_tree.py -v
UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run ruff check tests/test_body_map_contract.py

# mobile/ — Jest 29 uses singular --testPathPattern
bun run test -- --testPathPattern='body-map|controller|profile-screen|records|snapshot'
bun run lint
bun run typecheck
bunx expo install --check

# web/
bun run test -- --run
bun run lint
bun run build
```

If the environment cannot execute a native platform check, keep that verification item open and state the limitation. Passing mocked component tests does not prove actual SVG touch behavior.
