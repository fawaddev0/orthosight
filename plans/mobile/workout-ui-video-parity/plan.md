# Mobile workout recommendations and video parity

## Status and objective

Planning only. Prepared on 2026-12-08 for `feat/migrating-posture-correction-to-mobileapp`, starting at `4134796a360a247fdf899133d9cbd2e2716e012f`. No application changes are included.

Reproduce the current website's recommendation list and exercise video presentation with native React Native components. Preserve the assessment, saved results, recommendation data, and navigation when opening or leaving an exercise. Camera coaching belongs to the [separate posture migration plan](../mediapipe-posture-migration/plan.md).

Tasks and verification checkpoints are in [todo.md](todo.md).

## Decisions awaiting user input

Questions have been sent in chat. These are proposed defaults, not confirmed requirements:

1. Support Android and iOS in the first release.
2. Use native, on-device MediaPipe for the eventual Continue destination.
3. Initially open video/coaching only for Crossover Arm Stretch from terminal diagnosis `4860`, matching the current website. Expanding to crossover on other diagnoses, or adding other exercises, changes the scope of both plans.

Interpret “exact same UI” as matching the website's phone layout, content, ordering, fonts, colors, spacing, and behavior, with native safe areas and accessible controls. Operating-system video controls will differ from browser controls; record this explicit visual tolerance. Keep the app's existing portrait orientation. No desktop sidebar or desktop-width layout is required on a phone.

## Verified starting point

| Area | Current source and behavior | Mobile gap |
| --- | --- | --- |
| Results | `web/src/features/assessment/ResultStep.tsx:21`: next steps are hidden for `4820` and `4860`; recommendations are offered on terminal `4810`, `4820`, `4860`, `4910`. | `mobile/src/app/index.tsx` renders results inline and currently displays next steps for every diagnosis. Align only this result flow. |
| Recommendations | `web/src/features/assessment/ExerciseList.tsx:6`: numbered rows, name, dosage subtitle, circular play button. | `mobile/src/features/assessment/ExerciseList.tsx` only renders plain numbered text. |
| Availability | `ExerciseList.tsx:29` recognizes trimmed, lowercased `crossover arm stretch`; `web/src/App.tsx:99` additionally gates video and workout to `4860`. | No exercise playback action or capability mapping. Other website play buttons are visually active but inert; do not reproduce an unresponsive control. |
| Video | `web/src/App.tsx:83`: cancellable signed-URL request, 15-second timeout, loading/error/retry, inline autoplay, Back, Continue when ready. | No video route, player, or video dependency. |
| API | `backend/src/api/exercise_video.py:53`: GET `/api/v1/web/exercises/crossover-arm-stretch/video`, `{url: string}`, `Cache-Control: no-store`, 3600-second signed fixed MP4. | Add a mobile route; do not point the app at the web route. Current client snapshots omit this endpoint. Web's parity script requires byte-identical web/mobile OpenAPI fixtures and generated types. |
| Recommendations API | `mobile/src/api/client.ts` already uses shared POST `/api/exercise-plan`; `useAssessment.ts:116` verifies saved paths and persists the plan. | Reuse this flow. A broad recommendation API versioning migration is outside this work. |
| Persistence | `mobile/src/storage/repository.ts` persists assessment snapshots and plans in SQLite. | Route transitions must not create a second assessment controller or lose the current snapshot. Signed URLs must stay transient. |
| Stack | Expo `~57.0.27`, React Native `0.86.3`, Expo Router, Bun, bundled NotoSans/PlayfairDisplay, `react-native-svg`. | Add SDK-compatible `expo-video`; preserve strict TypeScript. Actual website is Vite/React despite the root overview calling it Next.js. |

## Visual acceptance contract

Use `web/src/App.css` and the current bundled fonts as the reference. Capture fresh website screenshots before implementation; existing decision-tree screenshots do not cover these screens.

- Results retain the white background, centered 720-point maximum content width, 22-point horizontal padding, 16-point gaps, green `#203e2e`, body `#26382c`, and PlayfairDisplay heading.
- Recommendation heading: NotoSans semibold, 22-point size, 24-point top margin. Rows: 24-point index column, flexible content, 44-point play control, 14-point gaps, 16/12-point padding, and `#e5e9e6` dividers except after the final row. Names are 16-point semibold; dosage is 14-point gray `#68756c` with 4-point separation.
- Preserve exact dosage copy, singular/plural, ordering, and the website's `Reps not specified · Sets not specified` fallback. Do not substitute coaching hold durations for missing prescribed dosage.
- Keep the website's displayed content: names and dosage. Instructions, evidence quotes, and precautions are not newly exposed by this parity change.
- Video screen: centered Crossover Arm Stretch heading, 24-point horizontal padding, safe top/bottom spacing, centered 16:9 player, black background, 12-point corners, maximum height approximately 65% of the available viewport, and Back/Continue actions at opposite ends. On phones the title resolves to 26 points.
- Buttons retain 54-point minimum height, 20-point corners, green primary/outline styles. Support text wrapping, font scaling, screen readers, and safe areas without clipped actions. Preserve the 44-point play control; allow a larger invisible touch area where needed.
- Unavailable exercises retain their row and play-circle geometry but use a visibly disabled control with an accessible unavailable state. This is an intentional correction to the website's inert buttons, not expanded exercise support.

## Architecture and integration contract

1. **One assessment owner.** Lift the existing `useAssessment` instance into a provider above the relevant Expo Router stack. The assessment screen consumes that instance; video and coaching routes read the same validated plan. Keep non-route modules outside `src/app/`. Use focus-scoped Back handling so the root screen cannot undo an assessment answer while a video or coaching route is active.
2. **Stable exercise identity.** Define a small typed local capability map with ID `crossover-arm-stretch`, the current name match, and an allowed diagnosis policy. The plan API currently has no exercise ID or media field. Resolve the exercise against the active plan before navigation; do not invent a new server response field or serialize the whole diagnosis into route parameters.
3. **Dedicated route.** Proposed route: `src/app/exercises/[exerciseId]/video.tsx`. Pass the exercise ID only. Missing/stale plan context, invalid IDs, or unsupported diagnoses return safely to results. A cold start resumes the saved assessment/results, not a stale player.
4. **Mobile API alias.** Add GET `/api/v1/mobile/exercises/crossover-arm-stretch/video` using the existing server signing helper and response model. Keep the web route working. Keep storage keys on the server and preserve `no-store`. Export OpenAPI from the actual FastAPI app and synchronize both fixtures (`mobile/tests/fixtures/openapi.json`, `web/src/test/fixtures/openapi.json`) and both `src/api/generated.ts` files. Generate once and preserve byte identity; `web/scripts/check-assessment-parity.mjs:101` enforces this contract.
5. **Typed media request.** Add a cancellable GET client using the existing `/api` base plus `/v1/mobile/...`. Validate the response and an HTTPS playback URL. Use the website's 15-second request budget, ignore late responses, cancel on Back, and fetch a fresh URL on reopen/retry. Do not persist or log the signed URL.
6. **Native video.** Use SDK-57 `expo-video` with lifecycle-managed player ownership. Handle loading, buffering, ready, fetch failure, playback failure, retry, and completion. Do not force users to watch the whole video before Continue; the website permits Continue once the source is ready. Native readiness must confirm the source can load. Pause on route blur/background and release on unmount. Returning from coaching may need a refreshed URL; never start two players.
7. **Continue seam.** Agree the coaching route and typed exercise ID with Plan 2. The final release enables Continue when video is ready and the real coach is available. During an independently tested UI milestone, keep Continue disabled with a clear unavailable state until Plan 2 is integrated; do not ship an enabled button with an empty destination. Final combined acceptance requires the working destination.

## Implementation order

1. **U1:** Capture the parity reference and confirm the scope decisions.
2. **U2–U4:** Add the mobile video route, synchronize OpenAPI, and implement a tested media client.
3. **U5–U6:** Preserve assessment ownership across routes and replace the plain list with the website recommendation layout.
4. **U7–U8:** Add SDK-compatible video support and implement the native video route.
5. **U9:** Integrate the Plan 2 Continue destination and verify complete navigation and visual parity.

The backend alias and reference capture can proceed independently. The player depends on the mobile API client and route context. The final Continue handoff depends on Plan 2; recommendation rendering does not depend on MediaPipe.

## Verification and completion criteria

- Recommendation fixtures cover ready, insufficient evidence, empty lists, long names, missing dosage, singular/plural, and supported versus unavailable controls. Existing assessment and snapshot tests remain green.
- Contract tests verify the new mobile route and unchanged web route, signing behavior, error statuses, and `no-store`. Both clients use the synchronized regenerated schema/types; `bun run check:parity` from `web/` passes.
- Component/navigation tests cover request cancellation, stale responses, retry, unavailable exercise routes, playback failure, disabled Continue states, hardware Back, swipe Back where applicable, and process restart. Back from video restores the exact diagnosis and plan without undoing an answer.
- Compare paired website/native screenshots at equivalent logical phone widths, including approximately 390 points and a smaller phone. Review text wrapping, spacing, colors, safe areas, and larger text. Native player controls are the documented tolerance.
- Physical-device checks verify playback, interruptions, background/foreground, Back from video and coaching, URL retry, and preserved assessment data on each selected platform. A mock player does not verify real playback.
- Run `bun run lint`, `bun run typecheck`, and focused Jest tests from `mobile/`. If backend code changes, use scoped API checks and `tests/test_exercise_video.py`; do not run unrelated backend suites.
- Application source and all `data/**/layer*.json` remain unchanged during this planning work. Implementation must never edit clinical layer datasets.

## Risks and boundaries

- **Unconfirmed scope:** Extra videos require assets, catalog mapping, backend contracts, and exercise-specific coaching. They are not covered by copying the crossover screen.
- **Lost assessment state:** A second `useAssessment` instance or global Back listener can overwrite SQLite or pop an answer. Provider and navigation tests must precede route integration.
- **Expired playback:** The current website does not recover media errors or expired URLs. Add explicit native retry rather than caching a temporary link.
- **Current website tests:** A focused exercise test run on 2026-12-08 reported five failures in the pose subsystem. Do not claim the whole website baseline is green; triage belongs to Plan 2. UI/video reference tests should be run separately.
- **Visual differences:** Native font metrics and operating-system media controls prevent an unqualified pixel-identical claim. Record paired screenshots and the accepted native-control tolerance.
- No authentication, RAG behavior change, generic exercise library, offline video downloads, session history service, deployment, or app-store submission is included.

## Official technical references

- [Expo SDK 57 video](https://docs.expo.dev/versions/v57.0.0/sdk/video/): native player and lifecycle APIs. Install through `bunx expo install expo-video`, then rebuild the development client if its native modules change.
- [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction.md): native dependencies require a compatible app binary.
- [Posture migration plan](../mediapipe-posture-migration/plan.md): ownership of camera, MediaPipe, coaching UI, and Continue integration.
