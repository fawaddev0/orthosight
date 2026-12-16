# Mobile design system implementation plan

Prepared on 2026-12-12. Design source is [shared/DESIGN.md](../../../shared/DESIGN.md). Ordered implementation tasks are in [todo.md](todo.md).

## Outcome and scope

Apply the supplied design language across the existing Android and iOS app. Deliver warm paper backgrounds, white surfaces, Inter typography, blue actions, consistent spacing, restrained borders, and accessible native controls. Keep OrthoSight content and identity throughout the assessment, recommendations, video, and camera coaching journeys.

Implementation targets `mobile/`. This planning deliverable lives in `plans/mobile/design-system/`. Verification consists of lint, typecheck, and manual device review, as requested.

Preserve assessment payloads, questionnaire values, clinical wording, media mappings, stored assessments, exercise eligibility, route guards, playback lifecycle, and pose processing. Treat all clinical layer JSON as read-only. Presentation changes must continue to use the current API contracts and assessment provider.

## Current implementation

| Area | Existing source | Migration work |
| --- | --- | --- |
| App shell | `mobile/src/app/_layout.tsx` | Own font readiness and navigation background alongside the existing providers. |
| Assessment | `mobile/src/app/index.tsx` | Replace local green/serif styles and the inline button factory. Cover every node type and recovery state. |
| Body selection | `mobile/src/features/assessment/body-map/RegionPicker.tsx`, `BodyFigure.tsx` | Restyle toggles, selection indicators, guidance, and Continue. Retain image coordinates and side mapping. |
| Movement media | `mobile/src/features/assessment/Illustrations.tsx` | Apply shared surface and media-frame styling. Preserve all existing photographs and lookup keys. The exported `BodyMap` is currently unused by the main route. |
| Recommendations | `mobile/src/features/assessment/ExerciseList.tsx` | Apply type, divider, spacing, and play-button tokens. Preserve dosage text and supported exercise policy. |
| Video | `mobile/src/app/exercises/[exerciseId]/video.tsx` | Restyle title, surrounding surfaces, messages, loading feedback, and Back/Continue actions. |
| Coaching | `mobile/src/features/exercises/WorkoutScreen.tsx`, `CoachCamera.tsx` | Restyle floating status, controls, setup panel, progress, and rep count with readable camera overlays. |
| Fonts and configuration | `mobile/assets/fonts/`, `mobile/app.json` | Existing fonts are Noto Sans and Playfair Display, registered through `expo-font`. Add local Inter weights and connect readiness to the actual Router entry. |

The app uses Expo SDK 57, React Native 0.86, Expo Router, Bun, StyleSheet, and an existing `expo-font` dependency. `package.json` points to `expo-router/entry`. Route work belongs in `src/app/`, with reusable UI outside that directory. An `android/` directory exists, so app-config changes require checking how the native project consumes them.

## Design translation decisions

These defaults resolve differences between the supplied marketing-oriented reference and the current native app.

| Design concern | Mobile implementation decision |
| --- | --- |
| Colors | Preserve all supplied palette values in one typed token module. Use `#f6f5f4` for page backgrounds, `#ffffff` for surfaces, `#000000` for primary text, `#31302e` for secondary text, `#615d59` for supporting text, and `#e6e6e6` for dividers. |
| Action color | Use `#0075de` for primary actions and selected/focused indicators, with `#005bab` when pressed. Secondary actions use white or transparent surfaces and ink text. |
| Decorative colors | Restrict sticker colors to existing illustration treatments or nonessential decoration. Reuse current clinical images and OrthoSight icons. |
| Fonts | Bundle open-source Inter Regular 400, Medium 500, SemiBold 600, and Bold 700 with its license. Map each weight explicitly to its loaded family. |
| Font startup | Load local Inter through the existing `expo-font` runtime API in `_layout.tsx`. Gate route rendering until ready. Provide visible recovery and a system-font fallback if loading fails. Keep the assessment provider mounted consistently across startup and recovery. |
| Type scale | Preserve the reference roles and tracking in the token layer. Use heading-2 at 26/32 for normal page titles, heading-3 at 22/28 for sections, title at 20/28 for callouts, body at 16/24, compact body at 15/20, captions at 14/20, and eyebrows at 12/16. Line-height values are native numeric units. Large display roles remain available for a suitable existing surface. |
| Font scaling | Allow system text scaling. Use flexible height and wrapping for titles, choices, cues, and actions. Keep timer numerals legible as values change. |
| Spacing | Use 4, 8, 12, 16, 24, 28, and 32 logical units. Start phone gutters at 16 and larger-phone/tablet gutters at 24. Retain the existing 720-unit maximum reading width. |
| Shapes | Use 4-unit input corners, 5-unit compact row corners, 8-unit utility controls, 12-unit cards/media frames, 16-unit large panels, and full rounding for primary/secondary CTAs and circular play controls. |
| Targets | Keep primary assessment actions at least 54 units high and other controls at least 48 units high where practical. Ensure every interactive target covers at least 44 by 44 logical units, including scaled SVG hotspots. |
| Elevation | Define flat, soft, and elevated native styles. Apply hairline borders by default. Select compatible iOS/Android shadow properties after checking the installed runtime and native architecture. |
| Color mode | Follow the app's configured light appearance. Use a localized inverse treatment for camera overlays and video wells. |
| Camera overlays | Use opaque or sufficiently opaque near-black panels with white text above live video. Apply blue to active controls and progress. Keep the central body region visible and the overlay touch behavior intact. |
| Status colors | Carry the existing error color `#8a2828` into a named mobile semantic token. Pair errors, paused states, and completion with text and accessible announcements. Keep functional camera landmark color in a separate named overlay token. |
| Contrast | Use muted ink for readable supporting copy. Reserve faint ink for nonessential decoration unless its rendered pairing passes contrast review. Use ink-colored icons on pale circular controls and white icons on blue controls. |
| Navigation | Style the current Expo Router stack and in-screen navigation. Retain existing Back, Start Over, Continue, and setup interactions. |

Create only components consumed by current screens. The reference's pricing, subscription, marketing navigation, footer, and generic example surfaces serve as visual guidance for applicable primitives. The implementation follows the existing mobile journey.

## Component structure

Use a static typed theme, since the app currently has one configured appearance. Keep feature state in its current owners.

```text
mobile/src/theme/
  tokens.ts          # Colors, spacing, radii, layout, opacity, overlay roles
  typography.ts      # Explicit Inter family mapping and native text styles
  elevation.ts       # Platform-compatible surface depth styles
mobile/src/components/ui/
  AppText.tsx        # Typography variants with native Text props
  Button.tsx         # Primary, secondary, utility, and icon actions
  Surface.tsx        # Card/panel chrome with composable children
  ChoiceControl.tsx  # Radio and checkbox choices with visible indicators
```

Use explicit TypeScript unions and native prop types. Accept caller styles and accessibility props where needed. Keep radio, checkbox, and button semantics distinct. Expose loading, disabled, pressed, and selected states through typed props. Preserve text labels and control dimensions while busy. Put feature-specific rendering in assessment and coaching modules.

Use theme tokens directly for simple screen layout and existing SVG attributes. Extract repeated patterns only when existing consumers justify them. Keep the present StyleSheet approach and installed dependencies.

## Implementation sequence

1. **D1 — Establish tokens and Inter startup.** Connect the theme to the real Router entry and migrate the root background. This provides a visible first slice and verifies font loading early.
2. **D2 — Add text and surface primitives.** Apply them to the saved-assessment and recovery presentation.
3. **D3 — Add action controls.** Introduce shared Button and migrate the video screen as its first consumer.
4. **D4 — Migrate assessment actions and choices.** Replace the inline factory with Button and ChoiceControl while retaining the current handlers and request feedback.
5. **D5 — Migrate assessment content and ratings.** Cover profile, safety screening, questions, movement checks, questionnaires, diagnosis, informational, and recovery content.
6. **D6 — Migrate body selection and movement frames.** Apply common controls and SVG color tokens to the current media presentations.
7. **D7 — Migrate recommendations.** Apply shared typography and accessible icon controls to exercise rows and their surrounding result states.
8. **D8 — Migrate coaching.** Apply the inverse overlay roles, setup surfaces, action controls, progress, and timer styles.
9. **D9 — Complete visual consolidation.** Remove obsolete style declarations and font registrations after all consumers migrate. Finish native device review and static checks.

D2 and D3 follow D1. D4 follows D2–D3. D5 follows D4. D6 follows D4. D7 follows D5. D8 follows D2–D3. D9 follows every migration task. Execute in the listed order for straightforward review and consistent intermediate screens.

The supplied design source takes precedence for this mobile refresh over the older green/Playfair visual targets in the workout parity plan. Continue using the existing workout behavior and floating-camera layout established by the current code and posture plans.

## Acceptance and verification

Run `bun run lint` and `bun run typecheck` from `mobile/` after each migration checkpoint. Review rendered Android and iOS screens at a small phone width, a typical phone width, and a supported tablet width. Include large system text, safe areas, software keyboard behavior where applicable, and VoiceOver/TalkBack control labels.

Review saved-assessment resume, recovery errors, body/side selection, profile selection, safety screening, ordinary questions, movement photographs, both questionnaire layouts, diagnosis/handoff, recommendations, video loading/error/ready states, and coaching setup/active/paused/interrupted/error/complete states. Capture paired screenshots of representative states before and after migration.

Confirm Back restores the same assessment, restart confirmation remains reachable, repeated taps respect busy state, supported video navigation still opens the existing exercise, and disabled controls remain identifiable. On a native development build, confirm playback, camera permissions, visible landmarks, readable cues, and reachable End set controls.

The implementation is complete when current mobile screens consume the theme, Inter resolves at the intended weights, all actions expose their states, and the reviewed layouts remain readable across supported device sizes. Record any unavailable native platform or device review explicitly.

## Risks and implementation notes

- **Font registration.** Runtime loading makes font readiness explicit across existing native projects. Inspect platform family names, offline startup, and failure recovery. Remove legacy plugin entries only after checking the native build workflow. Expo supports runtime loading and config-plugin embedding in SDK 57. [Expo SDK 57 Font documentation](https://docs.expo.dev/versions/v57.0.0/sdk/font/)
- **Dense route source.** `index.tsx` currently mixes rendering and state callbacks in long expressions. Migrate one node family at a time and preserve callback arguments, pending-button identity, and questionnaire values.
- **Source gaps.** Disabled, loading, error, native focus, and camera-overlay roles require the mobile decisions above. Review their rendered contrast before finalizing the migration.
- **Camera performance.** Keep theme values static. Limit `CoachCamera.tsx` edits to visual tokens. Preserve frame processing, landmark coordinates, smoothing, publication cadence, and lifecycle handling.
- **Native media differences.** Apply the design to the app-owned player frame and controls. Review operating-system player controls on each platform.
- **Existing plans.** The new directory keeps the current workout and posture implementation records available. Reconcile overlapping mobile UI edits against the actual working tree before implementation.
