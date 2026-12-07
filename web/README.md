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
