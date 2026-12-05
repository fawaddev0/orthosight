# Simple two-condition RAG evaluation checklist

Active plan: `tasks/plan.md`. This replaces the expanded T01–T09 checklist; its history is archived in `tasks/archive/rag-evaluation-expanded-2026-12-01/`.

Status: evaluator and report implemented; focused offline checks pass. Six-case live verification is blocked by network access and automatic approval review.

## Step 1 — Six inputs
- [ ] Reuse exactly TC-04/05/06/17/18/19 and their supplied expected exercises/precautions.
- [ ] Validate diagnosis/phase mapping and ensure expected answers never enter RAG requests.
- [ ] Remove blanket source-review gating; preserve review notes as metadata.
- Acceptance: exactly six runnable cases with all original reference items retained.
- Verification: focused fixture/input tests.

## Step 2 — Real execution and comparison
- [ ] Reuse real capture/replay and save actual selected evidence and responses per case.
- [ ] Add isolated, structured semantic judging with matched/missing/contradicted/uncertain per expected item.
- [ ] Validate judge completeness and actual-output citations; preserve grouped qualifiers and negation.
- [ ] Retain independent literal citation/source checks and per-case error continuation.
- Acceptance: every case has actual output and item-level findings, or a specific execution/grading error.
- Verification: scorer controls, malformed-judge tests, error continuation tests.

## Step 3 — Report and feature verification
- [ ] Produce results.json and report.md with exercise/precaution coverage, reasons, provenance problems, and errors.
- [ ] Correct CLI exits and verify saved report/replay behavior.
- [ ] Run focused evaluator unit tests, lint, and typecheck.
- [ ] Run all six cases once through real services and record the resulting findings.
- Acceptance: evaluator works even if RAG cases fail; no requirement to fix production behavior or get 18/18 passes.
- Verification: one real six-case command plus focused offline checks.

## Current next action

Inspect the existing evaluator, reuse its capture/report state, and implement the simplified comparison/reporting contract. Do not restart source adjudication or old T01–T09 gates. Do not modify unrelated existing work.

## Execution log

2026-12-01: Simplified plan at the user's explicit request. Archived prior plan/checklist; changed planning files only. Existing implementation and captured results remain intact. Implementation completion has not been claimed.

2026-12-01: Implemented semantic comparison and validation, per-case scores, JSON/Markdown reports, CLI exit codes, and saved-result replay. `pytest tests/test_rag_eval_scoring.py tests/test_rag.py -q`: 60 passed. Scoped Ruff and strict mypy passed. Sandboxed live run returned six Cloudflare service errors; unsandboxed retry was rejected by automatic approval review. A successful live run remains outstanding; see `backend/docs/rag-evaluation.md`.
