# Body-map intake implementation plan

Date: 2026-12-06. Status: planned; implementation has not started.

Task checklist: [todo.md](./todo.md). This plan is separate from the unfinished RAG work in `tasks/plan.md` and `tasks/todo.md`, as authorized by the user.

## 1. Outcome and scope

Replace the separate region and pain-subregion screens with one visual intake screen. The patient selects a pain location on a body figure, confirms the selection, and reaches the existing About You step. The backend still traverses the existing region and subregion nodes and receives exactly the values it receives today.

Scope includes the Expo mobile client and the web assessment. Deliver shoulder first, then elbow and wrist, with the same mapping contract and interaction rules. The final feature covers all currently enabled regions. Preserve the existing assessment after intake, including Left, Right, and Both sides in the profile.

Use package artwork and interactions as the foundation. Add only the joint hotspots that the packages lack. A broad muscle selection is a location hint, not a diagnosis and not sufficient evidence to invent a more precise answer.

No implementation changes are authorized by this planning document alone. The user's latest instruction is to plan first.

## 2. Findings from the actual repository

| Existing file | Finding and consequence |
|---|---|
| `data/layer0.json` | Root `0100` saves `primaryRegion`; `0110`, `0120`, and `0130` save `painSubRegion`. All current detail choices lead to `0200`. |
| `data/layer0.json`, node `0200` | `affectedSide` is a required profile field with `left`, `right`, and `both`. Preserve this field and its validation. |
| `backend/src/decision_tree/core.py` | `get_next_node()` validates one hotspot answer and writes its `saveTo` field into context. Reuse this behavior. |
| `backend/src/api/main.py` | Actual assessment endpoint is `POST /api/decision-tree`; it accepts one node answer per call. Do not introduce a route migration in this feature. |
| `web/package.json`, `web/vite.config.ts` | Web currently uses Vite and React, despite the root overview describing Next.js. Follow the actual implementation. |
| `web/src/components/BodyMapStep.tsx` | Existing hand-drawn SVG and region lookup are incomplete for elbow/wrist. Replace their use for the new root screen. |
| `web/src/App.tsx` | Requests, history, and answer recording live in App. Add a dedicated compound-intake path without refactoring unrelated assessment behavior. |
| `web/src/components/PatientProfileStep.tsx` | Profile owns local values; add an optional initial-value input for the side hint. Key/reset values by assessment step. |
| `mobile/src/app/index.tsx` | Body-map nodes currently render text buttons. Replace the root rendering with the new body-map component, retaining accessible text choices. |
| `mobile/src/features/assessment/useAssessment.ts` | Existing revision guards, retry, replay verification, and persistence must also cover compound intake. |
| `mobile/src/storage/repository.ts` | Version-1 snapshots store individual traversal steps and drafts. Extend with optional metadata while accepting existing snapshots. |
| `mobile/src/features/assessment/records.ts` | Body-map answers currently are not recorded in patient history. Add their human-readable labels. |
| `mobile/package.json` | Expo 57, React Native 0.86.3, React 19.2.3, and `react-native-svg` 15.15.4 are installed. Use versioned Expo documentation. |
| `mobile/bun.lock`, `web/bun.lock` | Both clients use Bun. Update the corresponding lockfile with each dependency change. |

There are existing unrelated changes in `mobile/src/app/index.tsx`, `mobile/src/features/assessment/Illustrations.tsx`, mobile assessment tests/assets, `web/src/App.tsx`, and `web/src/App.css`. Inspect their current diff before editing and preserve those changes. Do not reset files or overwrite in-progress exercise work.

## 3. Dependencies and compatibility checkpoint

Preferred pair:

- Mobile: `react-native-body-highlighter`.
- Web: `react-muscle-highlighter`, because its documented front/back, side callbacks, and muscle identifiers closely match the native package.
- Retain `react-body-highlighter` as a fallback candidate only if the preferred web package fails the compatibility check. It is not an additional dependency to install speculatively.

Official source evidence checked during planning:

- [Native package manifest](https://github.com/HichamELBSI/react-native-body-highlighter/blob/main/package.json): repository version 3.2.0; MIT; SVG dependency and React/React Native peers.
- [Native component source](https://github.com/HichamELBSI/react-native-body-highlighter/blob/main/index.tsx): front/back views, optional left/right callbacks, disabled parts, and shared muscle identifiers.
- [Web package manifest](https://github.com/soroojshehryar/react-muscle-highlighter/blob/main/package.json): repository version 1.2.0; MIT; React/React DOM 18 or 19 peers.
- [Web component source](https://github.com/soroojshehryar/react-muscle-highlighter/blob/main/index.tsx): matching callback shape and identifiers.
- [Expo 57 SVG documentation](https://docs.expo.dev/versions/v57.0.0/sdk/svg/): recommends the installed 15.15.4 version and supports interactive SVG.

Repository versions are not proof of the published package contents. Before implementation depends on these libraries, inspect the actual npm releases, exported declarations, bundled assets, license notices, and React 19 behavior. Pin the tested versions, then record those versions and results in `tasks/body-map/verification.md`.

Mobile installation must use `bunx expo install react-native-body-highlighter@<verified-version>` from `mobile/`. Web installation uses `bun add --exact react-muscle-highlighter@<verified-version>` from `web/`. Do not change the installed SVG version unnecessarily. Do not install development builds, native plugins, or alter Android/iOS projects unless compatibility evidence requires separate scope.

Compatibility exit criteria:

1. Both packages render in the existing client toolchains without type suppressions or peer overrides.
2. Front/back taps, highlighting, and callback side labels work in the actual released builds.
3. Anatomical left/right is verified visually; never assume the package's side label means the patient's side rather than the viewer's side.
4. Overlay alignment can use a fixed, documented model and viewBox without querying private DOM structure or deep-importing unexported assets.
5. All enabled joint choices can be reached through visible text alternatives, even where the package exposes no precise region.

If a dependency fails, keep the existing working screen, record the exact incompatibility, and select the fallback before building the rest of the feature. Do not patch `node_modules` or draw an entirely new full-body model.

For isolated runtime inspection before the main screens are connected, use explicitly temporary previews: `mobile/src/app/body-map-preview.tsx`, `web/body-map-preview.html`, and `web/src/body-map-preview.tsx`. They render synthetic selections through the real package, never submit patient data, and are removed before handoff. These are inspection scaffolds, not shipped routes. Their creation/removal must appear in the working diff and verification notes; do not temporarily overwrite the existing App or assessment screen.

## 4. Interaction specification

### Initial screen

- Title: the existing root node title, Where does it hurt?
- Show a front/back toggle and a body figure. Use one fixed model initially so overlays have one verified coordinate system; do not infer the model from biological sex.
- Shoulder, elbow, and wrist/hand are selectable only while their live root hotspot is enabled. Other body regions are visibly unavailable or inert.
- A precise hotspot immediately selects its canonical pain location and shows its patient-facing label. It does not send a network request until Continue.
- A broad muscle click highlights the corresponding joint and exposes the relevant precise choices in the same screen. It never advances to a separate region screen.
- Show an inline enlarged joint view for small targets. This is part of the intake screen, not an additional decision-tree step.
- Keep a visible Choose from a list alternative for every supported joint and its full set of pain choices. An ambiguous click may require one inline refinement.
- Continue remains disabled until exactly one valid region/subregion pair is selected. Changing the region clears an incompatible subregion and side hint.
- Front/back switching alone never silently changes the selected clinical value. Show the selected label even if its hotspot is on the other view.
- Keep symptom-pattern choices separate from anatomical hotspots. Clicking the neck alone never implies pain travelling down the arm.

### Side selection

- Store the anatomical side from a verified figure tap as an optional UI hint.
- At About You, preselect `affectedSide` when that hint exists and the profile offers that value.
- Keep Left, Right, and Both sides visible, editable, and required. A subsequent patient choice overrides the figure hint.
- Text selections without a side leave the profile side unselected. Do not default to right.
- Do not write `affectedSide` into server context until the existing profile submission does so.
- The current tree represents one primary region and subregion. Both sides uses the same selected pain location; if locations differ, ask the patient to select the most bothersome location. Do not introduce independent bilateral paths.
- Returning to the profile after its submission should restore its explicit answer from context; a previous body hint must not overwrite it.

### Loading, failure, and navigation

- Continue shows progress and disables duplicate submissions throughout both API calls.
- A failed call retains the figure selection and current root screen. Retry resubmits the same selection through the normal path.
- No intermediate subregion screen flashes between the calls.
- Back from the first profile returns to the combined figure with the prior selection restored.
- Back through a legacy saved assessment retains its original one-step behavior unless the new grouping metadata identifies a compound intake.
- Start Over invalidates pending calls, clears selection/history/drafts, and loads a fresh root.
- On mobile, hardware Back follows the same grouping behavior as the visible Back control.

## 5. Mapping contract

Add `contracts/body-map/intake-cases.json` as a test-only, framework-neutral contract fixture. It lists all existing enabled region/subregion pairs, expected node sequence, and profile-side options. The clinical JSON and API remain authoritative at runtime. This fixture must not become a second production routing table.

Each client owns typed local mapping code because platform events and geometry differ. Both clients must pass the common contract cases. Neither client imports another client's source files, and backend tests read only the neutral fixture and clinical data.

Define these local types in each client's `body-map/types.ts`:

- `BodyView`: `front | back`.
- `PrimaryRegion`: `shoulder | elbow | wrist`.
- `PainSubRegion`: a discriminated union tied to its matching primary region, covering the 16 values below.
- `AnatomicalSide`: `left | right`; profile values additionally permit `both`.
- `BodyMapDraft`: current view, optional focused region, and optional resolved selection.
- `BodyMapSelection`: a valid region/subregion pair, optional anatomical side, and source `hotspot | muscle | text`.
- `BodyMapResolution`: `resolved`, `needs_refinement`, or `unsupported`, with typed payloads. Never use a fake default region.

Keep raw package slugs/view/callback side separate from canonical values. Normalize them at the package wrapper boundary.

### Component and function boundaries

| Export | Location and contract |
|---|---|
| `resolveBodyPart()` | Each `mapping.ts`. Accept a package slug, body view, optional raw side, and enabled-region information; return a `BodyMapResolution`. |
| `validateSelection()` | Each `mapping.ts`. Narrow unknown/persisted input to a valid discriminated region/subregion pair; reject invalid values instead of casting them. |
| `normalizeAnatomicalSide()` | Each `mapping.ts`. Apply the orientation established for that package/model/view; return no hint for an absent or unverified side. |
| `BodyFigure` | Each `BodyFigure.tsx`. Encapsulate package imports and dimensions; expose raw part taps and precise overlay selections. Accept an overlay layer so view geometry remains separate from routing. |
| `BodyMapStep` | Existing web/new mobile component. Controlled `draft`, `disabled`, `onDraftChange`, and `onConfirm` for combined root intake. Accept the current node and retain an ordinary `onSelect(value)` path for legacy detail nodes. |
| `resolvePainLocation()` | Each `flow.ts`. Accept the current root node/context, validated selection, request function, and cancellation/current-revision guard. Return intermediate and final real steps, or throw without side effects. |
| `selectPainLocation()` | Mobile hook and the web App handler. Acquire pending guard, run resolver, commit history/records/profile draft once, and own retry/error handling. |

Mobile's parent screen already renders the step title; the new child must not duplicate it. Web's existing component owns its title and continues to do so. Package-specific objects never enter API payloads or persisted canonical selection fields.

### Full coverage matrix

| Primary region | Existing `painSubRegion` | How the new screen supplies it |
|---|---|---|
| shoulder | `front_shoulder` | Dedicated anterior shoulder hotspot. A broad anterior deltoid click offers front/outer/top refinement. |
| shoulder | `back_shoulder` | Dedicated posterior shoulder hotspot. A broad posterior deltoid click offers back/outer/top refinement. |
| shoulder | `outer_arm` | Dedicated lateral shoulder/upper-arm hotspot or explicit text choice. Do not map every deltoid click here. |
| shoulder | `top_shoulder` | Small superior-joint hotspot in the enlarged view or explicit text choice. Do not equate all trapezius with this value. |
| shoulder | `deep_all_around` | Explicit symptom-pattern choice; never inferred from a surface tap. |
| shoulder | `neck_to_arm` | Explicit travelling-pain choice; never inferred from tapping neck or upper back. |
| elbow | `outer_elbow` | Dedicated thumb-side elbow hotspot or explicit text choice. |
| elbow | `inner_elbow` | Dedicated pinky-side elbow hotspot or explicit text choice. |
| elbow | `front_elbow` | Dedicated elbow-crease hotspot or explicit text choice. A generic biceps click is insufficient. |
| elbow | `back_elbow` | Dedicated posterior elbow-tip hotspot or explicit text choice. A generic triceps click is insufficient. |
| elbow | `elbow_to_fingers` | Existing full symptom wording as an explicit choice. |
| wrist | `palm_wrist_fingers` | Palm-side wrist/hand hotspot or explicit text choice using the existing wording. This records location only; it does not claim tingling exists. |
| wrist | `thumb_side_wrist` | Dedicated radial wrist-edge hotspot or explicit text choice. |
| wrist | `pinky_side_wrist` | Dedicated ulnar wrist-edge hotspot or explicit text choice. |
| wrist | `back_center_wrist` | Dedicated dorsal wrist hotspot or explicit text choice. |
| wrist | `wrist_neck_referral` | Existing full symptom wording as an explicit choice. |

Broad package identifiers `deltoids`, `biceps`, `triceps`, `forearm`, and `hands` can focus a relevant area. A large muscle spanning multiple relevant locations returns `needs_refinement`; whole biceps/triceps/forearm regions must not be treated as exact joint hotspots. Unrelated muscles return `unsupported`.

### Mapping drift and labels

- Use root response hotspots to determine enabled primary regions.
- During submission, use the returned detail node to validate the selected subregion and obtain its authoritative label and routing metadata.
- The initial screen's static descriptions may mirror current wording, but contract checks must fail if those values disappear from clinical data. Do not silently fall back to the first hotspot.
- Reject unknown slugs, missing slugs, mismatched region/subregion combinations, disabled root regions, and invalid side values.
- A new tree region requires an explicit mapping update and passing contract tests. Do not auto-map an unfamiliar muscle name to a clinical answer.
- Keep geometry in normalized SVG coordinates keyed by model/view/side; keep canonical routing values out of coordinate calculations.

## 6. API traversal and local transaction

No new API endpoint, engine method, or combined backend request is required. Implement a dedicated helper in each client, `body-map/flow.ts`, injected with the existing decision-request function for testability.

For example, a confirmed left anterior shoulder location performs:

```json
{"nodeId":"0100","value":"shoulder","patientContext":{}}
```

Validate the first response: source node matches the root, `nextNode` is a `body_map` that saves `painSubRegion`, context has `primaryRegion: shoulder`, and its hotspots contain the selected subregion. Use that returned node's ID in the second request:

```json
{"nodeId":"0110","value":"front_shoulder","patientContext":{"primaryRegion":"shoulder"}}
```

Validate the second response: source matches the detail node; returned context retains the selected region/subregion; the next node is the expected profile continuation described by that selected hotspot. Today it is `0200`, but production traversal follows the response rather than hardcoding a jump.

Only after both calls succeed does the controller commit the next visible step, both answer records, and both internal history steps. Do not mutate the live context object while preparing requests. HTTP calls are not a backend transaction; the current stateless request/context API makes replaying the pair safe. Do not describe the network as atomic.

The helper returns the intermediate detail node/context and final node/context. It does not update React state or write storage. Each controller owns one local commit, error handling, cancellation/revision checks, and retry state.

For mobile replay, retain both real edges in history:

1. Root step with request `{value: primaryRegion}` and optional `bodyMapSelection` metadata identifying the grouped intake.
2. Detail step with request `{value: painSubRegion}`.
3. Current profile step with both returned context values.

The existing replay loop can still verify each real backend edge. Grouping is only a display/navigation rule. Never store a fabricated root-to-profile request.

### Failure rules

- First-call failure: no history/answer/context changes; preserve root draft.
- Second-call failure: same local result; retry starts again from the original root and original context.
- Invalid response/changed tree: retain selection, show an actionable compatibility error, and never jump directly to the profile.
- Rapid taps or double Continue: one pending transaction per assessment.
- Restart/unmount/Back while pending: invalidate the transaction. Check revision after each await and before commit; abort requests when supported.
- Retry action distinguishes a normal one-node request from a compound selection. It must never resend a compound selection through the old single-request path.
- Storage-save failure after successful traversal: retain the completed local state and use the existing Retry saving behavior. Do not repeat HTTP calls to retry a storage write.

## 7. Mobile storage compatibility

Extend `Draft` with optional `bodyMap?: BodyMapDraft`, and `Step` with optional `bodyMapSelection?: BodyMapSelection` on the root history entry. Keep snapshot version 1 because the additions are optional and old snapshots remain readable.

Validate every new optional field when present: valid view, supported region/subregion pairing, permitted side/source, and appropriate node placement. Older snapshots missing these properties retain their existing behavior. Do not discard user progress merely because it predates the figure.

Back from the profile collapses exactly the marked root/detail pair, restores the original root step/context/answers, and restores the saved selection into `draft.bodyMap`. It must not accidentally collapse a legacy path or unrelated two steps. Removing that pair also removes its answer records and later plan state.

Persist selection changes through `setDraft`. Resume may display an old saved selection offline; verification against the live tree still runs before traversal. Do not persist a partially completed compound HTTP operation. A process interruption between requests leaves the last persisted root and its draft.

For profile prefill, set the normal profile draft on successful compound completion. Existing explicit profile context takes precedence when revisiting a completed profile. Do not add a new storage table or database migration.

## 8. Exact implementation file inventory

All paths below are relative to `/home/fawad/projects/orthosight`. New means proposed; no implementation files have been created yet.

### Shared contract and backend verification

| File | Action and responsibility |
|---|---|
| `contracts/body-map/intake-cases.json` | New. All 16 canonical pairs, existing node sequences, valid side choices, and invalid-pair cases; test input only. |
| `backend/tests/test_body_map_contract.py` | New. Validate contract cases against real read-only datasets and engine; verify normal two-edge API behavior, side choices, unchanged downstream context, and data hashes. |

### Mobile

| File | Action and responsibility |
|---|---|
| `mobile/package.json` | Add the verified native highlighter dependency; retain current scripts and SVG dependency. |
| `mobile/bun.lock` | Resolve the exact tested package version. |
| `mobile/src/features/assessment/body-map/types.ts` | New. Draft, selection, resolution, view, region, subregion, and side types. |
| `mobile/src/features/assessment/body-map/mapping.ts` | New. Normalize package events, require refinement where ambiguous, validate canonical pairs, and supply patient labels/fallback choices. |
| `mobile/src/features/assessment/body-map/geometry.ts` | New. Verified model/view coordinates for precise joint hotspots and enlarged joint crops. No copied full-body drawing. |
| `mobile/src/features/assessment/body-map/BodyFigure.tsx` | New. Isolate package rendering, scaling, side normalization, highlighting, and SVG hotspot overlays. |
| `mobile/src/features/assessment/body-map/BodyMapStep.tsx` | New. Controlled intake UI, front/back toggle, inline joint focus, text alternatives, symptom patterns, selected label, and Continue. Also render legacy detail nodes safely. |
| `mobile/src/features/assessment/body-map/flow.ts` | New. Pure asynchronous two-edge resolver using injected API calls and runtime response checks. |
| `mobile/src/features/assessment/useAssessment.ts` | Add `selectPainLocation`, compound retry, guarded local commit, grouped Back, and profile prefill; preserve normal advance/replay behavior. |
| `mobile/src/features/assessment/records.ts` | Record real body-map values as human-readable question/answer entries, once per backend edge. |
| `mobile/src/storage/repository.ts` | Optional draft/group metadata types and validation; retain old snapshot compatibility. |
| `mobile/src/app/index.tsx` | Connect controlled body-map UI to the assessment hook; use correct region wording; preserve existing exercise and profile changes. |
| `mobile/tests/assessment/body-map-mapping.test.ts` | New. Shared contract, raw events, unsupported/ambiguous inputs, and side normalization. |
| `mobile/tests/assessment/body-map-flow.test.ts` | New. Sequential requests, response/context checks, second-call failure, and cancellation boundary. |
| `mobile/tests/assessment/body-map-screen.test.tsx` | New. Selection, view switching, refinement, explicit symptom choices, text fallback, accessibility states, and Continue. |
| `mobile/tests/assessment/controller.test.tsx` | Extend. Compound commit, retry, grouped Back, resume/replay, restart races, and normal-flow regression. |
| `mobile/tests/assessment/profile-screen.test.tsx` | Extend existing tests. New intake loading behavior and editable left/right/both prefill. Preserve unrelated tests. |
| `mobile/tests/assessment/records.test.ts` | Extend. Both body-map edges recorded once using authoritative labels. |
| `mobile/tests/storage/snapshot.test.ts` | Extend. New optional metadata, malformed combinations, and legacy snapshots. |

### Web

| File | Action and responsibility |
|---|---|
| `web/package.json` | Add the verified web highlighter and a focused test script/tooling because no test runner is currently configured. |
| `web/bun.lock` | Pin tested runtime and test dependencies. |
| `web/vitest.config.ts` | New. React component tests with jsdom, separate from the production Vite configuration. |
| `web/src/test/setup.ts` | New. Testing Library DOM assertions and cleanup. |
| `web/src/types.ts` | Add only needed API-aligned body-map metadata/route/response types; include boolean context values supported by the API. No new server fields. |
| `web/src/features/body-map/types.ts` | New. Matching canonical local types, draft, and grouped history metadata. |
| `web/src/features/body-map/mapping.ts` | New. Web package event adapter with the same canonical contract and ambiguity rules. |
| `web/src/features/body-map/geometry.ts` | New. Model/view coordinates for web hotspot overlays; verify against the web package rather than assuming native coordinates are identical. |
| `web/src/features/body-map/BodyFigure.tsx` | New. Package rendering, DOM/SVG interaction boundary, highlights, overlay scaling, and side normalization. |
| `web/src/features/body-map/flow.ts` | New. Two-edge resolver with injected existing requester and runtime response checks. |
| `web/src/components/BodyMapStep.tsx` | Replace root implementation with the controlled combined intake; retain compatible legacy detail rendering and text alternatives. |
| `web/src/components/PatientProfileStep.tsx` | Add optional initial profile values, preserving editable side options and clearing state between profile nodes. |
| `web/src/App.tsx` | Connect compound resolver, one local commit, history grouping, side hint, retry, and restart invalidation; preserve unrelated recommendation work. |
| `web/src/App.css` | Responsive figure, enlarged joint panel, text choices, selected/loading/focus states, and sufficient target sizes. Reuse existing colors/type styles. |
| `web/src/features/body-map/mapping.test.ts` | New. Contract cases and package-event normalization, including unknown and ambiguous regions. |
| `web/src/features/body-map/flow.test.ts` | New. Request sequence, context propagation, response validation, and failure cases. |
| `web/src/components/BodyMapStep.test.tsx` | New. Figure and keyboard/list selection, refinement, symptom choices, disabled states, and front/back behavior. |
| `web/src/components/PatientProfileStep.test.tsx` | New. Prefill, explicit override to both, required fields, and profile-node reset. |
| `web/src/App.test.tsx` | New. Root-to-profile flow, no intermediate flash, grouped Back, duplicate submission, retry, and restart race. |

### Planning and verification records

| File | Action and responsibility |
|---|---|
| `tasks/body-map/plan.md` | This document; update if implementation discoveries change the design. |
| `tasks/body-map/todo.md` | Ordered tasks, dependencies, acceptance criteria, and verification checkpoints. |
| `tasks/body-map/verification.md` | New during implementation. Record tested package versions, actual commands/results, side-orientation evidence, and screenshots/device checks. |

Temporary inspection files, explicitly removed before completion: `mobile/src/app/body-map-preview.tsx`, `web/body-map-preview.html`, and `web/src/body-map-preview.tsx`.

No production edits are planned in `backend/src/decision_tree/`, `backend/src/api/`, RAG code, `data/`, generated mobile API types, native platform projects, or unrelated illustration/exercise files. If a concrete compatibility issue needs an additional file, document that filename and reason here before expanding the implementation.

## 9. Accessibility and layout details

- Patient-facing names describe locations, not muscles or diagnoses.
- Text alternatives provide the complete flow with screen readers and keyboard navigation even if package SVG paths lack individual accessibility semantics.
- Overlay controls on web expose labels, selected state, focus styles, and Enter/Space activation. Native controls expose appropriate accessibility roles/states.
- Keep precise overlapping overlays from producing multiple selections; each tap resolves to one intended target or a refinement prompt.
- Provide at least 44 by 44 logical-pixel interactive targets in the enlarged joint panel and text list. Use zoom/refinement rather than making small nearby hotspots overlap unpredictably.
- Selected state uses an outline/label/check indicator in addition to color. Disabled areas never submit an answer.
- Preserve scroll position within inline refinement where practical. Focus the next step after successful continuation; announce errors without losing selection.
- Verify narrow phone layouts, landscape, large text, and desktop sizes. Do not add animations or 3D rendering for this feature.

## 10. Verification plan

### Contract and routing

- Every one of the 16 supported pairs matches a real enabled root branch and a valid detail hotspot.
- All valid selections reach the same next node/context as manual traversal.
- Left, Right, and Both remain accepted through the existing profile. Prefill is a UI convenience only.
- Invalid cross-joint pairs, unknown values, disabled regions, and changed response nodes cannot advance.
- Hash all active clinical `layer*.json` files before/after verification, including `data/layer0.json`; no clinical file changes are permitted.

### State and failure matrix

- Failure before first response, failure after first response, malformed first/second response, missing hotspot, and timeout.
- Retry after each failure without duplicate history or records.
- Double tap/Continue; restart during either call; delayed response after restart/unmount.
- Grouped Back from profile, ordinary Back after later steps, returning to an explicit side answer, and replacing a shoulder selection with elbow/wrist.
- Resume at root with selection, resume at profile after combined intake, replay of both real edges, legacy detail-node resume, and incompatible live tree.
- Storage failure after a successful local commit uses Retry saving and does not resend answers.

### Commands during implementation

Run from the specified subsystem directory. These commands are planned checks, not claims that checks have run.

```bash
# backend/
UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run pytest tests/test_body_map_contract.py tests/test_api_tree.py -v
UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run ruff check tests/test_body_map_contract.py

# mobile/
bun run test -- --testPathPattern='body-map|controller|profile-screen|records|snapshot'
bun run lint
bun run typecheck
bunx expo install --check

# web/ (after adding test tooling)
bun run test -- --run
bun run lint
bun run build
```

The installed Jest 29 uses the singular `--testPathPattern` flag. Do not run external RAG generation for intake verification. Backend production code is not changing, so do not expand into full RAG testing or unrelated backend type-check repairs.

Browser checks must exercise the real package, not only a mocked component. Native checks must also exercise real SVG taps; component tests cannot prove touch geometry or orientation. Use an available emulator/device for Android and iOS; record an unavailable platform as unverified instead of claiming it passed. Verify native hardware Back on Android. No app publishing or deployment is included.

## 11. Delivery sequence and completion criteria

Implementation order is detailed in `todo.md`: establish contract and dependencies; deliver shoulder on mobile; complete mobile elbow/wrist; deliver web parity; verify cross-client behavior.

The work is complete when both clients offer the combined intake for all three enabled regions, every canonical choice remains reachable, profile side choices remain editable, normal routing matches the old flow, failures/navigation/resume are covered, clinical datasets are unchanged, and actual verification evidence is recorded. Package compatibility or native interaction checks that remain unverified must be stated explicitly.

The highest-risk checkpoint is precise hotspot geometry and patient-left/right normalization. Resolve it before integrating controllers. If a full-body hotspot is too small or ambiguous, the specified inline joint view and text choice are the supported refinement path; never force a guessed clinical value.
