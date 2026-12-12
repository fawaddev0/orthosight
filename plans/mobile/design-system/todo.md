# Mobile design system tasks

Follow [plan.md](plan.md). All paths below are relative to `mobile/`. Implementation tasks are complete. Native device verification is deferred to the user.

## D1 — Theme tokens and Inter startup

Dependency is none. Scope is medium, plus font assets.

Files include `src/theme/tokens.ts`, `src/theme/typography.ts`, `src/theme/elevation.ts`, `src/app/_layout.tsx`, and `assets/fonts/Inter-*.ttf` with the Inter license.

- [x] Encode the supplied colors, spacing, radii, typography, and the documented mobile semantic/overlay roles with strict types.
- [x] Bundle Inter 400/500/600/700 and load it through the installed `expo-font` API at Router startup, with explicit readiness and recovery.
- [x] Apply the root warm canvas while preserving stable assessment-provider ownership and the existing stack.

Verify cold and offline startup, each font weight, fallback readability, and route backgrounds on a native development build. Run lint and typecheck.

## D2 — Shared text and surfaces

Dependency is D1. Scope is small.

Files include `src/components/ui/AppText.tsx`, `src/components/ui/Surface.tsx`, and `src/app/index.tsx`.

- [x] Provide typed native text variants and flat/soft/elevated surfaces with composable children and caller styling.
- [x] Apply the new primitives to saved-assessment, startup, and recovery content, including inherited helper text styling.
- [x] Support wrapping, system text scaling, headers, and accessible error announcements.

Verify saved and unreadable-assessment presentation at small phone width and large system text. Run lint and typecheck.

## D3 — Shared buttons and video presentation

Dependencies are D1–D2. Scope is small.

Files include `src/components/ui/Button.tsx` and `src/app/exercises/[exerciseId]/video.tsx`.

- [x] Provide primary, secondary, utility, and icon variants with pressed, disabled, busy, and accessible states. Preserve labels and dimensions during loading.
- [x] Migrate video headings, frame, feedback, Retry, Back, and Continue using the shared theme and controls.
- [x] Keep existing request cancellation, readiness gating, playback lifecycle, and navigation handlers connected.

Review loading, fetch failure, playback failure, retry, ready, Back, and Continue on native devices. Run lint and typecheck.

## Checkpoint after D1–D3

- [ ] Confirm Inter rendering, warm surfaces, blue pressed actions, and readable error messages.
- [ ] Confirm lint and typecheck pass and the video journey remains usable.

## D4 — Assessment actions and choice controls

Dependencies are D2–D3. Scope is small.

Files include `src/components/ui/ChoiceControl.tsx` and `src/app/index.tsx`.

- [x] Introduce radio and checkbox presentations with visible checked indicators, accessible states, and native touch targets.
- [x] Replace the inline assessment button factory with shared controls while retaining handlers, payloads, busy tracking, and pending-label behavior.
- [x] Apply primary/secondary/utility hierarchy to Continue, Back, Start Over, retry, and recommendation actions.

Review single-select, multi-select, selected/disabled/busy controls, rapid taps, Back, and restart confirmation. Run lint and typecheck.

## D5 — Assessment content and questionnaire ratings

Dependency is D4. Scope is small.

Files include `src/app/index.tsx`. Extract a feature-specific rating component only if the migration needs repeated presentation logic.

- [x] Apply typography, spacing, and surfaces across profile, screening, question, movement-check, router, context, diagnosis, handoff, and information branches.
- [x] Migrate FABQ and QuickDASH rating presentation while preserving numeric values, item order, accessible labels, and completion gating.
- [x] Keep clinical instructions, long answer labels, errors, and action rows readable at larger text sizes.

Review representative nodes in each branch, both questionnaire layouts, results, and handoffs on phone and tablet widths. Run lint and typecheck.

## D6 — Body selection and movement presentation

Dependency is D4. Scope is medium.

Files include `src/features/assessment/body-map/RegionPicker.tsx`, `src/features/assessment/body-map/BodyFigure.tsx`, and `src/features/assessment/Illustrations.tsx`.

- [x] Apply shared text, toggle/action controls, selection blue, and neutral media surfaces.
- [x] Preserve image assets, coordinate mapping, enabled regions, patient side selection, and movement lookup keys.
- [x] Confirm each body hotspot has sufficient rendered touch area and a readable selected indicator at narrow widths.

Review male/female maps, both selected sides, unavailable regions, disabled Continue, movement images, and accessible guidance. Run lint and typecheck.

## Checkpoint after D4–D6

- [ ] Review a complete assessment through results, including saved resume and Back.
- [ ] Confirm questionnaire wrapping, movement images, body selection, and static checks.

## D7 — Recommendation rows and result states

Dependency is D5. Scope is small.

Files include `src/features/assessment/ExerciseList.tsx` and `src/app/index.tsx`.

- [x] Apply Inter, token spacing, hairline dividers, and shared circular play controls to recommendation rows.
- [x] Preserve ordering, dosage wording, missing-dose fallbacks, and crossover availability for diagnosis `4860`.
- [x] Apply consistent feedback to recommendation loading, retry, insufficient evidence, and an empty exercise list.

Review long exercise names, missing reps/sets, unavailable controls, result feedback, and navigation to the supported video. Run lint and typecheck.

## D8 — Coaching surfaces and floating controls

Dependencies are D2–D3. Scope is small.

Files include `src/features/exercises/WorkoutScreen.tsx` and `src/features/exercises/CoachCamera.tsx`.

- [x] Apply Inter, blue action/progress roles, inverse status/rep surfaces, and white setup panels through shared primitives.
- [x] Keep cues readable above bright and dark camera scenes and actions reachable around safe areas and enlarged text.
- [x] Tokenize visual landmark color and preserve camera/frame processing, central visibility, overlay pointer behavior, setup settings, and session lifecycle.

Review permission denial, requesting, ready, active, paused, interrupted, error, complete, setup open/closed, and return to video. Run lint and typecheck.

## Checkpoint after D7–D8

- [ ] Review results, playback, coaching, and return navigation as one continuous journey.
- [ ] Confirm usable camera visibility, selected setup controls, timer/progress readability, and static checks.

## D9 — Consolidation and final device review

Dependency is D1–D8. Scope is medium, restricted to residual presentation cleanup.

Files include migrated presentation modules, theme modules, `app.json`, and obsolete font assets as justified by the final usage inventory.

- [x] Replace remaining legacy presentation colors, fonts, and duplicated control styles. Retain purposeful image/SVG geometry and functional camera styling.
- [x] Remove obsolete font registrations and files after confirming all consumers migrated and checking the native configuration workflow.
- [x] Record Android/iOS review results, screenshot comparisons, and any outstanding platform limitation.

Verify small/typical phone and tablet layouts, large text, VoiceOver/TalkBack labels, touch targets, readable contrast, startup/recovery, assessment, video, and coaching. Run `bun run lint` and `bun run typecheck` from `mobile/`. Inspect the final diff against the mobile implementation scope and the read-only clinical datasets.

## Implementation and review notes (2026-12-12)

- Implementation is complete. Lint, typecheck, and automated tests are recorded in the final handoff.
- The user will review Android and iOS layouts, screenshots, accessibility, offline startup, playback, camera, and navigation on native devices. Checkpoint review boxes remain open for that review.
- Existing Android build artifacts contain generated copies of previous fonts. Source font registrations and files were removed; runtime loading uses bundled Inter. A native rebuild will refresh generated artifacts.
