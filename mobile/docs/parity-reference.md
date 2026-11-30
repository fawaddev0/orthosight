# Mobile parity reference

Baseline captured 2026-11-30. This is partial evidence; T01 remains incomplete.

## Dataset inventory

- `data/layer0.json`: 7 nodes; body_map: 2, diagnosis: 1, info: 1, patient_profile: 2, router: 1.
  SHA-256: `45462745f64a2a9ffc9f4847510d5e8a4ee12eb29aa089f4ac10bd57b569bc09`
  Nodes: `0100` (body_map), `0110` (body_map), `0200` (patient_profile), `0210` (patient_profile), `0300` (router), `0800` (diagnosis), `0900` (info).
- `data/layer1.json`: 10 nodes; diagnosis: 4, question: 2, screening: 4.
  SHA-256: `aea7bca12cf781a261223517d992e907f0b4a0409c1d15c82bc118d509927293`
  Nodes: `100` (screening), `110` (screening), `120` (screening), `130` (screening), `200` (question), `210` (question), `300` (diagnosis), `400` (diagnosis), `500` (diagnosis), `999` (diagnosis).
- `data/layer2.json`: 13 nodes; context_eval: 1, diagnosis: 8, questionnaire_eval: 4.
  SHA-256: `10bf3aa637cfd353535459de89d0a59d3c0c0dae90d015d0d2c03616e9a63b1a`
  Nodes: `2000` (context_eval), `2410` (questionnaire_eval), `2420` (questionnaire_eval), `2430` (questionnaire_eval), `2440` (questionnaire_eval), `2910` (diagnosis), `2920` (diagnosis), `2930` (diagnosis), `2940` (diagnosis), `2950` (diagnosis), `2960` (diagnosis), `2970` (diagnosis), `2980` (diagnosis).
- `data/layer3.json`: 30 nodes; diagnosis: 14, question: 4, self_test: 12.
  SHA-256: `da5e73b9bec9a1d2d33bc758a06ae8c47dd612cf9c2d5c44590baae65b44edf4`
  Nodes: `3000` (self_test), `3100` (self_test), `3200` (self_test), `3210` (question), `3300` (self_test), `3310` (self_test), `3400` (self_test), `3410` (self_test), `3420` (self_test), `3430` (self_test), `3435` (question), `3500` (self_test), `3505` (question), `3510` (self_test), `3520` (self_test), `3530` (question), `3910` (diagnosis), `3920` (diagnosis), `3930` (diagnosis), `3935` (diagnosis), `3940` (diagnosis), `3950` (diagnosis), `3955` (diagnosis), `3960` (diagnosis), `3962` (diagnosis), `3970` (diagnosis), `3980` (diagnosis), `3982` (diagnosis), `3984` (diagnosis), `3990` (diagnosis).
- `data/layer4.json`: 25 nodes; diagnosis: 10, question: 6, questionnaire_eval: 9.
  SHA-256: `70b0ec490623a4bafbf7c792a758107c0d41a3de1fd56167d6990399b32245ba`
  Nodes: `4100` (questionnaire_eval), `4110` (question), `4200` (questionnaire_eval), `4210` (question), `4300` (questionnaire_eval), `4350` (questionnaire_eval), `4400` (questionnaire_eval), `4500` (questionnaire_eval), `4510` (question), `4600` (questionnaire_eval), `4610` (question), `4700` (questionnaire_eval), `4710` (question), `4750` (questionnaire_eval), `4760` (question), `4810` (diagnosis), `4820` (diagnosis), `4830` (diagnosis), `4835` (diagnosis), `4840` (diagnosis), `4850` (diagnosis), `4860` (diagnosis), `4870` (diagnosis), `4910` (diagnosis), `4920` (diagnosis).

## Baseline checks

- Initial branch: `main`, one commit ahead of `origin/main`; `tasks/plan.md` and `tasks/todo.md` modified; `tasks/archive/` untracked.
- `web`: `bun run build` passed; `bun run lint` passed with an existing `react(only-export-components)` warning in `components/ui/button.tsx:55`.
- Local Vite and FastAPI servers rendered root, shoulder map and first profile in the browser. Root and shoulder synthetic responses are in `tests/fixtures/decision-cases.json`; schema is in `tests/fixtures/openapi.json`.
- Production API base specified by plan: `https://orthosight.vercel.app/api`; local backend: `http://127.0.0.1:8000/api`; local website: `http://127.0.0.1:5173`.
- No Android device was listed by `adb devices` at baseline.
- Remaining T01 evidence: narrow screenshots and computed appearance across all node types and important states, full synthetic branch fixtures and media inventory. Do not treat this partial baseline as acceptance.
