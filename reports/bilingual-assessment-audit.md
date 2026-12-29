# OrthoSight bilingual assessment audit

29 December 2026 · Web app · In-app browser · English and Urdu

**Fix the upper-back safety screen first.** On a short phone, the user can submit “None of these” before reading even one complete warning. The same fixed footer also covers focused choices on other screens.

## What was tested

I used the app’s mock account on a separate local origin, switched languages on live steps, and checked the rendered layout, accessibility tree, focus, and control bounds. Sizes below are CSS pixels reported by the browser. The main checks used 320 × 568 and 354 × 767, with a desktop sample at 1309 × 818. I inspected the implementation to locate likely fixes. All five routes were sampled in both languages. The app offers one language at a time.

| Region | Path tested in English and Urdu | Most useful reproduction |
|---|---|---|
| Shoulder | Right shoulder, outer shoulder, symptoms. Also checked left shoulder selection and restart. | At 354 px, read the English Back button below the six cards. At desktop width compare Urdu navigation and answer text. |
| Elbow | Right elbow, outside bump, symptoms | Switch to Urdu and compare the five cards, age question and multi-select history. Check the final card below the fold. |
| Wrist | Right wrist, pinky-side edge, symptoms | In English, Tab from the thumb-side card to the pinky-side card. The footer masks the label. |
| Neck | Neck, back of neck, symptoms | At 320 px in Urdu, compare the first age option with the footer fade. |
| Upper back | Upper Back shortcut, safety check, “None of these”, symptom history | At 320 px, compare the first warning with the immediately available negative answer. |

These are representative intake paths. Later decision branches, movement tests, results, workouts, native mobile apps, live screen-reader speech, forced colors and browser text zoom remain unverified. This is a manual audit, without an axe or pa11y scan or a conformance certification. No clinical content or app code was changed for this report.

## P0 · Prevent accidental safety answers

**1. The default action can skip unread warnings.** At 320 × 568 in Urdu, the first of eight checkbox rows starts at y=500. The enabled negative answer starts at y=492. In English the first row spans y=456–618 and the button starts at y=508. I activated it without scrolling and reached symptom history. The uncertainty option is last, around y=1500 in both languages.

- Put “None of these” in the list after the warnings as an explicit, mutually exclusive choice. Keep uncertainty distinct. Require a selection before enabling a stable Continue action. Preserve existing routing for every answer.
- Keep emergency instructions visible in normal flow. Reduce the header and place a short localized instruction immediately above the list. Avoid using scroll position as evidence that someone read the warnings.
- **Pass when** an untouched list cannot advance, negative and positive selections cannot coexist, and keyboard users can read and reach every option before submitting. Check both languages and switching mid-selection.
- **Where** — `web/src/features/assessment/NodeScreen.tsx`, safety checkbox branch, and the shared action bar. Check every route using this branch.

## P1 · Restore visibility and input access

**2. The footer covers focused content.** At 354 × 767 the focused pinky-side wrist card ended at y=704. The lower label faded out and hit testing near its bottom returned Back. On the short Urdu neck form, the first age choice appeared almost white under the same fade. The wrist focus outline remained partly visible.

- Use a separate scrollable content area between header and actions, or keep actions in normal flow on short screens. If fixed positioning stays, measure the whole bar including fade and safe area. Reserve that space and set scroll padding and focus margins on the actual scroll container. Account for the sticky header too.
- **Pass when** Tab and Shift+Tab reveal each full label and focus ring, and clicking the label never activates footer controls. Repeat with long Urdu labels and enlarged text.
- **Where** — `web/src/App.css`, especially `.assessment-action-bar` and its pseudo-element.

**3. The body map is hard to target.** At 320 px each hotspot measured about 21 × 21 px, increasing to about 25 × 25 at 354 px. The visible circles are smaller. Only Upper Back has a separate text shortcut. The two figures have no visible front/back captions or side labels.

- Provide a localized list for all five regions with left/right choices where relevant. Keep it synchronized with the figures. Add visible view captions and patient-side labels. Enlarge hit areas toward 44 × 44 px without overlap, or show one larger figure at a time. Keep anatomy unchanged in RTL.
- **Pass when** every region and side can be chosen without precise pointing. Check actual hit areas and spacing at 320 px. Size alone does not establish a WCAG failure where spacing exceptions apply.
- **Where** — `web/src/features/assessment/body-map/BodyFigure.tsx` and `RegionPicker.tsx`.

**4. The map exposes duplicate radio choices and excessive Tab stops.** Both figure controls and all 15 hotspots had a tab index of zero. ArrowRight on the front right shoulder left focus in place. Space selected a shoulder, but both views exposed checked radios with “selected” also in their names.

- Use one native radio group per logical choice, with the two illustrations reflecting the same selection. Alternatively use roving focus and arrow navigation. Retain a single localized status message. Keep accessible names stable and convey checked state through the control.
- **Pass when** Tab enters and exits each group once, arrows change the choice, Space selects, and one selection is announced. Verify visible focus on both figures.

**5. Urdu dashboard leaves important content in English.** The dashboard headings changed, but exercise names, all four sample precautions, the Precautions heading and “Play …” names stayed English. The Play label inherits Urdu from its parent. Users can miss instructions even after selecting Urdu.

- Localize the heading and playback action. Resolve reviewed translations by stable exercise and precaution IDs. Mark untranslated fallback text with its actual language and direction, and show a localized fallback notice. Keep the visible and spoken exercise names consistent.
- **Pass when** the same saved playlist has comprehensible instructions and uniquely named play buttons in both languages. Test missing translations separately.
- **Where** — `web/src/features/dashboard/Dashboard.tsx` and playlist content mapping.

**6. Required questions do not explain why Continue is disabled.** The shoulder form exposes a fieldset and a nested group repeating the question. An asterisk marks the legend, but the radio group lacks a required state. Elbow, wrist and neck also show a disabled Continue with no visible list of missing answers.

- Give each question one accessible name. Use native required radios or set `aria-required` on the radio group. For checkbox groups, describe the minimum selection in localized text. Show remaining required questions near Continue and link to the first unanswered one. Avoid repeating every legend in a second group.
- **Pass when** users can identify what remains, reach it by keyboard and complete the form without guessing. Confirm announcements with a screen reader.
- **Where** — `web/src/features/assessment/PatientProfileStep.tsx` and `RadioGroup.tsx`.

## P2 · Improve layout, language and orientation

**7. Back splits inside a word.** On the English shoulder and wrist pickers at 354 px, the label reads “Bac” then “k”. The shoulder button was 89 × 67 px. Give short actions intrinsic width, keep icon and word together, and remove arbitrary word breaking from short labels. Stack actions when translations need more space. Verify Back stays intact at both narrow widths. See `.actions`, `.action-back` and `.assessment-button` in `App.css`.

**8. Navigation consumes scarce vertical space.** Language controls and app navigation occupy about 124 px before progress and restart. The Urdu upper-back heading begins at y=250 on a 568 px screen. On returning to the map, the sticky navigation hid Start Over and the language selector was above the viewport. Combine header rows where space allows, reduce empty gaps, and align step focus below the sticky header. Preserve discoverable language access and test Back after scrolling.

**9. RTL navigation arrows keep English directions.** Urdu Continue on the map still points right and Back on the picker points left. Mirror only directional navigation icons under RTL. Use logical margins and check visual order against keyboard order. Verify Urdu forward points left and back points right. See `AssessmentButton.tsx`, `RegionPicker.tsx` and `App.css`.

**10. Urdu type sizes and line spacing vary sharply.** Desktop navigation measured 14 px, answers 19 px and the shoulder title 42 px with a 50.4 px line height. The two-line upper-back title looked crowded on the short phone. Give Urdu navigation a readable minimum, allow more line height for multi-line Nastaleeq headings and reduce oversized headings on narrow screens. Check dots and marks at 200% text size with both primary and fallback fonts. This is a readability finding, not a measured contrast failure.

**11. Urdu side labels use one grammatical form for every joint.** The map exposed “دایاں کہنی” and “دایاں کلائی”. Use complete localized phrases for each joint instead of prefixing every noun with the same word. Have a native Urdu reviewer check standalone labels, selected messages and left/right variants together. Share one formatter between the two body-map files.

**12. Progress is difficult to interpret visually.** Early steps show a dot or short line. The shoulder symptom form exposed a numeric value of 7 but no visible phase name. Add localized stage text beside the bar, such as “Symptoms”, and expose equivalent accessible value text. Avoid promising a fixed step count on branching paths. Verify that changing language preserves the current phase and answers.

## Regression checks

- Repeat the five paths above at both phone widths and desktop size in both languages. Add a landscape phone, 200% text scaling and a 320 px reflow check.
- Test keyboard-only use, touch, screen-reader speech in English and Urdu, forced colors and reduced motion. Run automated checks on each rendered step, including validation and dialog states.
- Preserve working behavior observed here. Switching languages kept the chosen shoulder. Space selected a hotspot. The restart dialog initially focused Cancel in Urdu, and Escape returned focus to Start Over in English.
