# OrthoSight web assessment

The Vite/React assessment follows the native mobile assessment. Web-owned modules in `src/features/assessment` reproduce its node presentation, questionnaire wording, illustration mappings, navigation, answer records and recovery behavior. The browser stores the current assessment in IndexedDB, including partial drafts and results. Resumed paths are replayed against the API before advancing or requesting recommendations.

## Development and verification

Run from `web`:

```sh
bun run dev
bun run test --run
bun run lint
bun run build
bun run check:parity --build
```

`ORTHOSIGHT_BACKEND_URL` controls the local Vite proxy (default `http://127.0.0.1:8000`). Without `VITE_API_BASE_URL`, requests use the same-origin `/api`. Existing origin-only overrides such as `https://backend.example` and explicit bases such as `https://backend.example/api` are both supported. Trailing slashes and an empty override are supported. This preserves the existing deployment configuration.

## Keeping mobile and web aligned

1. Review changes to `mobile/src/app/index.tsx`, the assessment feature modules, API contracts, and snapshot repository. Update equivalent web behavior in the same change.
2. Run `bun run sync:assessment-assets` to copy missing original assets. The command refuses conflicting files; review and explicitly resolve conflicts instead of silently overwriting them.
3. Generate API types from the same OpenAPI snapshot used by mobile. The existing mobile `generate:api` command produces `src/api/generated.ts`; copy that generated file and its schema fixture to web after review. Runtime imports never cross into mobile.
4. Run the full tests and `bun run check:parity --build`. The checker compares all 41 asset hashes, all 32 illustration mappings, questionnaire text/order, API schema and generated contracts. It loads no native runtime module.
5. Capture equivalent native and browser states using the same backend version and answers. Wait for fonts and active images. Review content geometry at equivalent widths before replacing screenshots.

Images are requested by the active node's explicit `media.alt` mapping. There is no eager public-asset glob or hashed duplicate of every illustration in the JavaScript build. Original assets remain byte-identical.

The reference report and screenshots are in `plans/web/mobile-decision-tree-parity`. The current implementation preserves mobile limitations: initial left/right-only intake, hidden `one_of_them`, shoulder-specific questionnaire heading, numeric phase classification, and explicit unavailable states for routers without options. Fixes to those behaviors should update both clients together.

## Evidence limits

Source and browser verification do not prove native pixel identity. Native comparison remains pending because the available Android emulator could not render the app without hardware acceleration. The reference report records completed checks and the remaining acceptance work. No backend, mobile, clinical dataset or deployment configuration changes are included.

### SLAP posture coach

On SLAP result 4860, play the Crossover Arm Stretch video and select Continue. The coach runs directly in the web app. Choose an arm and select Start session to request camera access. Back returns to the video and retained assessment. Camera frames are processed locally; the MediaPipe model and WASM files require network access. Camera access requires HTTPS or localhost.

The workout skeleton uses a display-only cache in `src/features/exercises/core/skeleton-overlay.js`: a valid pose is held for 200 ms, then fades over 200 ms. Consecutive live poses use a 60 ms smoothing time constant. These values can be tuned there after camera review. The exercise tracker and coach continue to use raw detections, never cached display coordinates.

The crossover workout focuses on both shoulders and hips and the selected arm's elbow and wrist. The fixed guide is a positioning aid; the display-only skeleton uses those landmarks. The model still estimates the full pose. The large status distinguishes visible joints from an actively measured hold or rest.

A hold requires 10 observed seconds. Every completed hold counts; its stability rating is recorded separately. During a brief uncertain position or missing required landmark, the timer pauses and retains compatible progress for up to 800 ms. A definite release must persist for 300 ms before an unfinished hold resets. Rest likewise requires 10 observed seconds with the arm released. When the person leaves the frame, rest progress pauses and resumes after they return in the released position. Camera gaps never add hold or rest time. Posture corrections require 2 seconds of continuous observations, and ordinary coaching notes remain visible for at least 3 seconds; completion, camera errors, and person discontinuities can interrupt them. Timing and geometry settings are in `src/features/exercises/core/tracking-policy.js`. Real-camera review and tuning remain necessary.

### Accounts and saved exercises

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `web/.env.local` for the target Supabase project. Apply the saved-exercises migration and enable email/password authentication. Email confirmation may be required depending on project settings.

For a demo build, provision a dedicated unprivileged account in the demo project and set `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD`. These values are public in the browser bundle. Anyone using the button shares that account and its saved workout playlist, so use synthetic data only. Signing out only ends the current browser session. Leave the demo variables unset to hide the button in other builds.

Every successful save replaces that account's previous workout playlist. Database row-level security restricts each playlist to its owner. Browser assessment drafts are scoped to the account; legacy unowned drafts are not migrated.
