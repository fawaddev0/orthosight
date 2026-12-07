# Verification evidence

## Direct web integration recheck (2026-12-08)

- The current implementation runs the crossover coach directly in `web`; the iframe, coach proxy and separate Vercel service described below were superseded. The earlier checks document the previous implementation and do not verify the current deployment.
- Web build, lint and assessment parity passed. Lint reports the existing fast-refresh warning in `components/ui/button.tsx`.
- Web Vitest passed all 335 existing tests using Node with `--pool=threads --maxWorkers=1 --no-file-parallelism`. The default worker configuration did not finish in this environment. Three additional workout tests passed: a camera stream arriving after unmount is stopped, a model arriving after unmount is closed, and a model initialization failure stops the stream and permits retry. These are mocked tests, not physical camera checks.
- A local browser loaded the assessment and advanced through shoulder selection to the About You screen. The complete SLAP path, viewport checks, physical camera behavior and HTTPS deployment remain unverified. No deployment was published.

- Coach: `pnpm install --frozen-lockfile`, `pnpm test` (12 files pass), `pnpm build` pass. Parser test failed before implementation and passes afterward.
- Web: focused tests, full Vitest suite (330 tests), `bun run lint`, `bun run build`, and `bun run check:parity --build` pass. Lint reports an existing fast-refresh warning in `components/ui/button.tsx`.
- Development routing checker passed on web port 5175 (5173 occupied) through coach port 5174. Built preview checker passed on web port 4175 through coach port 4174, including JavaScript and CSS MIME types.
- Vercel configuration validated against the downloaded official schema with Ajv (schema validation disabled for the schema itself because it declares draft-04; instance validation passed). No HTTPS preview deployment was available; actual Vercel routing remains unverified.
- Browser through web origin displayed crossover selected, left arm selected, and Start session before camera activation. Standalone URL displayed squat selected. Standalone coach viewed at 390 and 1440 viewport settings; complete embedded layout and assessment flow, camera allow/deny, physical left/right sets, initialization/active cleanup, missing-model and missing-service browser scenarios, and network frame inspection were not verified in a real browser. Automated tests cover the host timeout and readiness validation; tracker tests cover existing tracking logic.
- No deployment was published. Core tracker and clinical data remain unchanged.
