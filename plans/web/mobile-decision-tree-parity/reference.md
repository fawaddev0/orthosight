# Web/mobile parity reference and verification

Date: 2026-12-07

## Reference

Implementation worktree: `/tmp/orthosight-web-decision-tree-ui`, branch `refactor/web-decision-tree-ui`, based on local `main` at `04a9078f914788cf07f0a196537f62a89c73fcd1`. Mobile and backend source at kickoff match that revision. `source-hashes.json` records the exact mobile files used. The plan and byte-identical assets were copied from the original checkout before implementation. Backend, mobile and clinical JSON are unchanged.

The reference is mobile source, including its limitations: left/right-only initial intake; hidden `one_of_them`; shoulder-specific QuickDASH heading; numeric phase labels for regional IDs; unavailable/restart presentation for router/context nodes without options. The API returns `0820` without options during intake. Both clients therefore stop with the same unavailable message. This implementation deliberately does not add an automatic transition or change clinical routes.

## Implemented

- Mobile fonts, 720 px centered column, 22 px padding, spacing, colors, buttons, selected states, bottom actions, phase labels, titles and movement image geometry.
- Illustrated front picker, sex toggle, all enabled shoulder/elbow/wrist markers, anatomical side mapping, explicit Continue and profile carry-forward.
- Detailed location buttons, profile required/exclusive choices, safety screening, instructions and safety cues, all 32 movement mappings, FABQ/QuickDASH, routers, handoff/results/info and eligible recommendations.
- Web-owned copy of mobile controller semantics: records, draft reset/restoration, history, retries, pending/stale guards, path replay, saved plan and save recovery. IndexedDB replaces SQLite at the platform boundary.
- Keyboard radio groups, accessible SVG actions, heading focus, live errors, busy feedback, browser history and confirmation dialog cancellation/focus restoration.
- Asset/schema/questionnaire drift checks and explicit asset conflict detection.

## Automated evidence

`web/src/test/fixtures/all-nodes.json` contains 262 read-only node responses captured from the local main API at `127.0.0.1:8007`, covering every node family in shoulder, elbow and wrist. `assessment-parity.test.tsx` validates and renders all of them, checking question/option text, screening choices, mapped images, diagnosis text and unavailable routers. These are node-render fixtures, not a claim of complete native/mobile end-to-end clinical journeys.

The full suite currently has 319 passing tests in 11 files. It includes malformed response validation, full recommendation payloads, 35-second timeout and cancellation, legacy/current API overrides, controller hydration/draft carry-forward/stale response/replay/retry/duplicate/save failure cases, records, all 262 node renders, picker sides, profile/screen/questionnaire/results, IndexedDB ordered writes/failure/blocked-open recovery, and browser history ownership/reset/reload tests. Existing website profile tests remain passing.

TypeScript checking, Vite production build and lint pass. Lint retains only the pre-existing Fast Refresh warning in `web/components/ui/button.tsx:55`. No new lint warnings remain. Asset checker verifies 41 original and production copies, 32 mappings, 27 questionnaire items, OpenAPI schema and generated types. A deliberate asset mismatch is rejected and then restored before the final passing check. All 41 production preview HTTP URLs return byte-identical content; no hashed illustration/font duplicates appear at the build asset root.

## Real browser evidence

Isolated Chromium checked 10 representative nodes at 320, 390, 430, 768, 1024 and 1440 CSS px: 60 rendered cases. Fonts were ready, active images loaded, movement images stayed at 220 px high and at most 560 px wide, and no case overflowed horizontally. No page errors occurred. `screenshots/browser-evidence.json` records dimensions and image URLs. Screenshots at 390 and 1440 px are web regression references only.

Independent root-agent checks used the actual local API for female/right elbow intake, detail, profile, refresh and Resume; inspected shoulder/elbow/wrist illustration URLs; and tested in-app/browser Back. Dialog Escape cancellation restores focus. Independent browser navigation checks confirm in-app Back and browser Back each return exactly one assessment step. After two advances and restart, one browser Back returns to the previous about:blank page; restart entries do not trap the user. Browser adaptations retain semantic groups, arrow-key rating choices, focus visibility and native dialog focus containment.

## Incomplete acceptance

Actual native paired screenshots and geometry comparisons remain unverified. The Android SDK, Pixel_6 AVD and cached Expo Go APK were available, but `/dev/kvm` was absent. A headless software emulator connected to ADB but did not reach a usable rendered mobile screen. The attempt was stopped without modifying mobile source. No screenshot in this directory is presented as native evidence.

The following therefore remain unchecked in `todo.md`: paired native/web screenshot comparisons and the 2 px geometry acceptance; manual screen-reader verification; full 200% browser zoom/reflow evidence; complete cross-client end-to-end score/context parity for clinical paths beyond the baseline unavailable router; and exhaustive browser failure-state screenshots. Unit/controller tests and per-node fixtures cover substantial behavior but do not replace that runtime evidence.

These limitations prevent claiming that the plan's final native visual acceptance is complete. The requested branch contains the implemented web experience, tests and reproducible evidence for review; no push, merge, deployment or PR was requested.
