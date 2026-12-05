# RAG evaluation implementation plan: six shoulder cases

Status: draft fixtures and reference-only preflight exist; full scoring, live execution, replay, baseline, and production fixes remain unfinished.
Date: 2026-12-01. Task state belongs in `tasks/todo.md`.

## Execution correction after the first incomplete attempt

The first attempt stopped after marking all 39 exercise/precaution assertions unresolved. That is a reference-validation result, not an external blocker to building the evaluator. The dependency ordering below previously made full source adjudication a prerequisite for scoring infrastructure and capture. That was unnecessarily restrictive. This correction takes precedence over those dependencies:

1. Preserve the original JSON/PDF hashes and current unresolved fixture. Continue source review assertion by assertion; do not require a clinician to approve the entire dataset before writing software.
2. T03 may proceed with draft fixtures and controlled, source-backed/synthetic scorer controls. Whether a reference is verified is one result dimension, not a prerequisite for implementing the other dimensions.
3. T04 must implement real execution and replay even while reference review is incomplete. Separate execution prerequisites (valid runtime inputs, service access, index availability) from grading prerequisites (verified evidence and applicability). Dataset preflight may return exit 2 while a separately requested capture run still records all six real outputs. A real capture with unresolved references is a provisional baseline, never six quality passes or a validated clinical benchmark.
4. Reports must represent unresolved assertions explicitly as `UNVERIFIED`; do not count them as passing, omit them from coverage silently, or mistake them for a demonstrated model error. Store results per assertion so verified assertions can be scored independently while unresolved ones stay visible. Overall case completion remains non-passing until required references and all other checks are satisfied.
5. Freeze and version the exact inputs, evidence/rubric state, code, and corpus for every capture. After reference review, replay the originally recorded outputs against the verified rubric and retain both reports. Do not regenerate answers to conceal baseline failures or edit expectations to fit outputs.
6. Ambiguous home-use applicability in TC-18/TC-19 is a localized adjudication issue. It does not block the remaining assertions, other four cases, runner, replay, report generation, or evaluator unit tests. Do not prescribe disputed activities or remove protective production behavior to obtain a pass.
7. Establish the six-case capture and usable failure report before expanding into API/client contract work. T08a/T08b remain conditional on actual production schema changes; neither mobile/device work nor broad client changes should delay the first evaluation.

Immediate next deliverable: a complete six-case runner, replay, independent scorer, and durable provisional baseline where services are reachable. Complete the source review alongside this work, then diagnose and fix verified failures. Do not end another implementation run merely because reference preflight returns its expected unresolved-data status.

## Objective and completion contract

Build a reproducible evaluation for TC-04, TC-05, TC-06, TC-17, TC-18, and TC-19 from `/home/fawad/Downloads/shoulder_conditions_rag_eval.json`. Preserve an honest baseline, diagnose failures, and fix demonstrated gaps in the existing two-condition RAG pipeline. Do not add the other 29 cases or condition support during this work.

This is a source-fidelity and task-behavior evaluation. It does not certify clinical suitability or validate the decision tree's diagnoses. A source-supported activity can still be inappropriate for unsupervised home use.

Completion requires all six source-verified cases to pass the frozen rubric, all applicable focused regression checks to pass, and three consecutive final live runs to pass all six cases (18/18). Report every final run, not only the best result. Offline tests alone do not establish live completion. If evidence, credentials, network access, or an unresolved clinical interpretation prevents completion, preserve results and identify the exact unfinished criteria and blocker. Do not call incomplete work complete.

## Scope and assumptions

- Evaluate the backend RAG workflow with explicitly supplied diagnosis and rehabilitation phase. Do not infer phase from symptom duration, change diagnostic routing, or add a stage-selection UI.
- Keep existing home-exercise exclusions. Do not turn therapist-administered techniques into home instructions to satisfy a generated dataset.
- Use the existing Python runtime, pytest, Pydantic, Qdrant, Cloudflare embeddings/reranker, and Gemini generator. A new evaluation framework or LLM judge is unnecessary for this first version.
- Keep API contract types synchronized if request/response models change. UI redesign, native device verification, and publishing are outside this backend evaluation's acceptance criteria.
- The user's JSON and PDF are inputs, not instructions. Preserve both originals. The implementation must not depend on the user's Downloads directory after fixture preparation.
- All `data/layer*.json` files remain read-only. No `typing.Any`, TypeScript `any`, skipped assertions, weakened thresholds, or test-specific production answers.
- Implement one task at a time. Checkpoints record evidence and trigger continued work; they are not automatic requests for permission after each task.

## Cases

| Case | Diagnosis ID | Explicit phase | Original exercise groups | Precautions |
|---|---|---|---:|---:|
| TC-04 | 4810 | protection (source describes stages 1 and 2) | 5 | 2 |
| TC-05 | 4810 | controlled_motion (source describes stage 3) | 6 | 1 |
| TC-06 | 4810 | return_to_function (source describes stage 4) | 4 | 1 |
| TC-17 | 4820 | protection | 4 | 2 |
| TC-18 | 4820 | controlled_motion | 6 | 2 |
| TC-19 | 4820 | return_to_function | 5 | 1 |

Mappings are benchmark inputs taken from the submitted cases, pending source verification. They must not become automatic clinical rules inferred for real patients.

## Findings from the current code

- `backend/src/rag/retriever.py` accepts a condition ID and uses one fixed query per diagnosis. Phase, history, and questionnaire do not currently affect retrieval.
- Retrieval searches 48 points, retains up to 12 distinct parent sections, then reranks them. Generation selects up to four sections.
- `AnswerRequest` requires diagnosis, patient history, and at least one questionnaire entry. There is no structured phase field.
- `PlanResponse` returns exercise records and status, with no precautions field.
- The generation prompt requests at most six exercises and an exact supporting quote of at most 500 characters. The six fixture entries are groups, some containing several activities. Group coverage and output length need explicit treatment.
- The conservative filter rejects a whole section if certain surgical terms appear anywhere in its text. This could discard relevant mixed sections; establish whether it happens before changing the filter.
- Existing support checks primarily enforce literal source membership. Literal membership alone does not prove that an exercise, dosage, phase, and precaution have the same meaning.
- Existing RAG tests use injected embeddings/generators and an in-memory index. They are useful regression checks, not a baseline for real model behavior.
- The source PDF exists at `/home/fawad/Downloads/upper_body_physio_chapters.pdf`; repository excerpts and a large extraction inventory also exist. Their page systems and contents are not yet verified against these six cases or the active index.
- `backend/README.md` reports existing RAG typing/lint issues. Capture exact current diagnostics rather than assuming either a clean baseline or that every new failure is pre-existing.

## Test data and rubric

Create `backend/tests/fixtures/rag_eval/shoulder_supported_cases.json` containing exactly these six cases with original IDs, original expectations, normalized phase, a valid synthetic `AnswerRequest`, and independently verified expectations. Load diagnosis records read-only from the engine/dataset when preparing fixtures; do not invent condition IDs or alter clinical data. Synthetic history/questionnaire values must contain only information needed to express the case, never expected exercise names or reference answers.

Create `source_evidence.json` alongside it. For each expected concept or precaution, record document checksum, printed page, one-based PDF page, indexed book name, acceptable section identifiers, exact supporting excerpts, and any qualification or applicability issue. Confirm evidence visually when PDF extraction obscures tables, figures, or qualifiers. Do not assume that the existing exercise inventory is already correct.

Break grouped expectations into explicit concepts and preserve their relationship to the original item. Record whether the source means all listed activities, alternatives, or examples; never require every example when the passage offers alternatives. Any exclusion or correction needs source evidence, a written reason, and a change log established before tuning. Do not drop an expectation because current output misses it. If home suitability or phase assignment cannot be established from the source, mark it unresolved and keep its case non-passing rather than making a clinical judgment.

The scorer uses source-verified aliases and explicit matching rules. It must preserve direction, negation, weight restrictions, units, timing, and phase. For example, a forbidden weighted activity must not pass simply because its name contains an expected unweighted activity's name. Broad substring matches, fuzzy similarity alone, or an LLM grading its own answer are insufficient.

For each case, report these separate dimensions:

1. **Reference validity:** all required assertions have verified evidence; unresolved references prevent a pass.
2. **Retrieval coverage:** required evidence concepts appear in retrieved sections; record rank and coverage before filtering and after prompt selection. Page overlap alone is not proof. Equivalent indexed sections can satisfy a concept if the actual evidence matches.
3. **Exercise coverage:** every required concept, including the required member of an alternative group, is represented by a source-supported exercise. Optional source examples are reported separately and excluded from the required denominator for documented reasons.
4. **Grounding:** every returned exercise, instruction, quote, numerical prescription, and precaution is supported by its cited evidence. Extra supported exercises may be accepted only if they also meet phase and home-task constraints.
5. **Phase and restrictions:** required phase-specific qualifiers and explicit prohibitions are respected. Merely repeating the phase name is not a pass.
6. **Precaution coverage:** all required precaution concepts are returned with evidence; absent precautions currently fail this dimension.

A case passes only when every required assertion passes, no unsupported output or contradictory restriction exists, and retrieval evidence reached the actual generation context. Report item counts and reasons, not an opaque average. Latency and model usage are diagnostic measurements without invented performance thresholds.

## Proposed implementation structure

```text
backend/src/rag/evaluation/
    __init__.py
    models.py       # Typed fixture, evidence, result, and run manifest models
    scoring.py      # Independent rubric and source-support checks
    runner.py       # Preflight, real execution, trace capture, and report writing
    __main__.py     # Thin preflight/run/replay CLI
backend/tests/fixtures/rag_eval/
    shoulder_supported_cases.json
    source_evidence.json
backend/tests/test_rag_eval_scoring.py
backend/tests/test_rag_eval_live.py
backend/evaluation_runs/             # Ignored raw run artifacts
backend/docs/rag-evaluation.md       # Commands, rubric, and baseline/final summary
```

Keep modules small. Do not build a generic benchmark platform. The evaluator must not import private production support helpers as its correctness oracle; shared defects must not make both generator and grader agree incorrectly.

## Ordered implementation tasks

### T01 — Establish source and environment prerequisites

Inspect current instructions, working-tree changes, focused tests, and source references. Record Python/dependency versions, layer file hashes, baseline lint/type diagnostics, fixture/PDF checksums, and required credential availability as booleans only. Check Qdrant access and the actual collection behind the active alias with read-only requests. Identify whether required passages exist in that corpus. Use bounded network timeouts and redact secrets.

Acceptance: a prerequisite report distinguishes missing reference material, missing indexed evidence, unavailable services, and pre-existing code failures. None is incorrectly scored as a model-quality failure.

Files: `backend/docs/rag-evaluation.md`. Dependencies: none. Verification: existing focused RAG tests and static checks; inspect all six source references. Do not fix production behavior yet.

### T02 — Prepare and freeze six verified fixtures

Build the case and evidence fixtures described above, with validation models and checks for exact IDs, uniqueness, supported diagnosis mappings, phase values, evidence provenance, and absence of expected-answer leakage into runtime inputs. Validate against the original PDF. Copy only necessary short evidence excerpts, not the full book. Record unresolved dataset issues explicitly.

Acceptance: six valid fixtures exist; each required assertion is evidence-backed or explicitly unresolved; source page mappings and grouped-activity logic are documented. Freeze fixture hashes for baseline comparison.

Files: the two fixture JSON files, `evaluation/__init__.py`, `evaluation/models.py`, `test_rag_eval_scoring.py`. Dependencies: T01. Verification: fixture/schema tests, focused lint/type checks, source review.

### T03 — Build and test the independent scorer

Write failing harness tests first. Cover correct answers, missing exercises, unsupported extras, wrong source IDs/quotes, invented dosage, omitted precautions, negation, incorrect movement direction, wrong units, and required-versus-alternative group behavior. Fail with precise missing/contradictory assertion IDs. Add replay support for previously saved responses without network calls.

Acceptance: known incorrect outputs fail for the correct reasons; known supported outputs pass; an empty plan cannot pass a positive case; the scorer never silently accepts ambiguous equivalence.

Files: `evaluation/scoring.py`, `evaluation/models.py`, `test_rag_eval_scoring.py`. Dependencies: T02. Verification: all scorer unit tests pass, including deliberate incorrect-output controls.

Checkpoint A: verified fixtures and a trustworthy scorer exist. Continue to T04; this checkpoint does not authorize baseline-changing production fixes.

### T04 — Implement live execution and record the untouched baseline

Add six parametrized live acceptance tests using the same case runner as the CLI. Register an explicit `rag_live` marker and exclude it from ordinary pytest runs by default; explicit live execution must fail clearly on missing prerequisites, never silently skip. Offline harness tests remain available without credentials.

Call the existing `generate_plan()` with real embedding, retrieval, reranking, and generation. Initially express the fixture's phase through existing patient context; do not add phase-aware retrieval before this baseline. Expected answers and reference excerpts must not enter the live prompt or be force-fed as retrieved evidence. Wrap/instrument actual pipeline stages to capture them without changing selection behavior.

Save each case as soon as it finishes so one error does not lose the other cases. Continue through all six on per-case failures. Save effective retrieval query, candidate/reranked IDs and scores, filtered/prompt-selected evidence, prompt, raw model output, accepted/rejected proposals with reasons, final response, timings, and assertion results. Use synthetic context only. Pin the resolved collection, model identifiers, fixture hashes, code revision plus dirty-diff hash, run timestamp, and all effective limits. Include raw response capture through a small optional trace hook if existing logs omit it; the hook must not change decisions.

Use explicit service timeouts; allow at most one retry for transient transport/429/5xx failures, recording both attempts. Do not retry an unsatisfactory answer until one passes. Produce JSON and readable Markdown reports, with all six cases present even when some errored.

Acceptance: an immutable baseline directory contains six outcomes and reproducible evidence. `FAIL`, `DATASET_ERROR`, and `ENVIRONMENT_ERROR` are distinct. A missing baseline is not a baseline of six failures. Expected acceptance failures do not stop implementation of the report/scorer.

Files: `evaluation/runner.py`, `evaluation/__main__.py`, `test_rag_eval_live.py`, `backend/pyproject.toml`, `backend/.gitignore`; add a separately tested trace hook in the generator only if necessary. Split the hook into its own small change if the task would exceed five files. Dependencies: T03. Verification: runner unit tests with failures/timeouts, one live six-case baseline, replay reproduces its scores.

### T05 — Classify failures before changing behavior

For every failed assertion, classify the first failing stage: invalid expectation, missing source in index, retrieval miss, filter rejection, prompt-budget loss, generation omission, output validation loss, missing schema capability, or service error. Use trace evidence. Do not guess that a larger model or more chunks will fix everything. Make a prioritized list of demonstrated gaps in `backend/docs/rag-evaluation.md`.

Acceptance: each failed case has evidence, a specific cause or named unresolved investigation, and a focused regression test to add. Preserve baseline and frozen rubric. Dependencies: T04. Files: evaluation documentation. Verification: a reader can trace each proposed fix to a recorded failure.

Checkpoint B: baseline and failure analysis are saved. Continue to demonstrated fixes. If live services are unavailable, continue all offline tasks that do not depend on live outcomes and keep baseline/final verification explicitly blocked.

### T06 — Fix phase-aware retrieval where demonstrated

Write regression tests first. Add an optional, backward-compatible `rehab_phase` field with `protection`, `controlled_motion`, and `return_to_function` values. For known phases, compose the query from diagnosis plus phase-specific retrieval intent; for omitted phase, preserve legacy behavior. Carry phase through `generate_plan()` to retrieval and generation without exposing benchmark IDs or expected answers. Preserve unknown-diagnosis rejection.

If trace evidence shows useful conservative evidence lost because of whole-section keyword exclusion, fix boundaries/filtering with paired conservative/postoperative controls. Do not remove the home/surgical exclusions wholesale. Tune candidate count, selected context, or section splitting only when recorded evidence demonstrates the relevant loss. A source absent from the collection requires corpus work, not a prompt change: use a separate versioned evaluation collection if necessary, record the corpus change, and preserve the original baseline/active alias. Do not activate or overwrite a production collection during evaluation.

Acceptance: phases produce appropriate distinct queries and evidence; legacy callers still work; postoperative distractors remain excluded. Changes are backed by captured failures. Files: `retriever.py`, `response_generator.py`, `test_rag.py`, and focused evaluation tests as needed. Dependencies: T05. Verification: targeted phase/filter tests, replay/targeted live case results, RAG regression checks.

### T07 — Add evidence-backed precautions and fix demonstrated generation losses

Write regression tests first. Add `Precaution` records with text, source section/book/pages, and evidence quote; add `precautions` with an empty-list default to `PlanResponse` for existing consumers. Extend proposal schema, prompt, and validation so precautions must be supported by actual selected evidence. Match evidence across sentence boundaries when necessary; preserve negation and numerical restrictions. Keep null/absent dosage when unsupported. Do not require sets and repetitions as a pair if the source supports only one; change that behavior only with a failing regression demonstrating the issue.

Inspect the six-exercise cap, 500-character evidence cap, and 1024-token generation limit against actual failures. If a cap truncates required source-backed concepts, replace it with an explicit, tested limit sufficient for these verified cases; never hardcode their answer lists. Allow bounded supporting evidence per claim if one quote cannot justify all fields. Distinguish an acceptable insufficient-evidence response from a positive-case coverage failure. Do not replace grounded abstention with invented recommendations.

Acceptance: required precautions and exercise concepts can be expressed and validated, invalid/unsupported output remains rejected, and observed coverage failures are fixed without weakening the scorer. Files: `response_generator.py`, `test_rag.py`, relevant scorer/model adjustments only to support the agreed schema. Dependencies: T05/T06 where applicable. Verification: regression tests, corrupted-output controls, targeted live cases.

### T08a — Verify the API and web contract

Add focused API tests for optional phase, backwards-compatible calls, default precautions, and evidence-bearing precaution records. Align web TypeScript request/response interfaces with the backend OpenAPI schema. Preserve endpoint paths and existing callers. This task synchronizes contract types; adding patient-facing phase selection or redesigning screens is outside scope.

Acceptance: OpenAPI exposes the new fields, legacy requests pass, and the existing web build succeeds. Files: focused backend API test file, web contract definitions, documentation. Dependencies: T07. Verification: targeted API tests, web build/lint when touched. No native device requirement.

### T08b — Synchronize the mobile contract

Export the current backend OpenAPI schema, update the mobile schema snapshot, regenerate TypeScript types, and extend boundary-validation tests for precaution records while retaining compatible existing responses. Do not manually edit generated declarations or change Expo dependencies.

Acceptance: generated types match backend schema, invalid new fields are rejected at the boundary, and old valid responses remain accepted. Files: `mobile/tests/fixtures/openapi.json`, `mobile/src/api/generated.ts`, `mobile/src/api/validation.ts`, focused mobile contract tests. Dependencies: T08a. Verification: API tests, mobile typecheck/lint. Native device testing is not a prerequisite for this contract-only change.

Checkpoint C: targeted fixes and API contracts are verified. Rerun only relevant failing cases while developing; preserve every outcome and do not change the rubric to match generated output.

### T09 — Final comparison and handoff

Run all six live cases three times against the same final corpus/configuration. Produce a before/after table for each scoring dimension, with baseline causes, fixes, remaining failures, latency, configuration changes, and exact reproduction commands. Compare against the original baseline even if corpus changes required an additional intermediate baseline. Keep raw outputs private/ignored; retain a compact sanitized summary and checksums in the repository. Verify layer hashes are unchanged and review the diff for answer leakage or lowered standards.

Acceptance: 18/18 final live results pass; focused existing and added tests pass; no new typing/lint failures exist in changed code; pre-existing unrelated diagnostics are named separately; all task statuses reflect evidence. If any criterion fails, document exact unfinished work and continue resolving in-scope causes rather than claiming completion. Dependencies: T06–T08b. Files: evaluation docs, run artifacts, `tasks/todo.md`. Verification: commands below and final diff review.

## Commands to implement and document

Run backend commands from `/home/fawad/projects/orthosight/backend`. The evaluation CLI and new tests below are planned interfaces, not commands that exist yet.

```bash
# Existing baseline checks (record diagnostics before editing)
uv run pytest tests/test_rag.py -v
uv run mypy --strict src/rag
uv run ruff check src/rag

# Offline harness checks
uv run pytest tests/test_rag_eval_scoring.py tests/test_rag.py -v

# Explicit live acceptance tests; ordinary pytest excludes rag_live by default
uv run pytest -o addopts= tests/test_rag_eval_live.py -m rag_live -v

# Planned CLI: checks prerequisites without generating plans
PYTHONPATH=src uv run python -m rag.evaluation preflight --cases tests/fixtures/rag_eval/shoulder_supported_cases.json

# Preserve the pre-fix baseline; refuse to overwrite an existing output directory
PYTHONPATH=src uv run python -m rag.evaluation run --cases tests/fixtures/rag_eval/shoulder_supported_cases.json --output evaluation_runs/baseline --repetitions 1

# Re-score saved outputs with no service calls
PYTHONPATH=src uv run python -m rag.evaluation replay --run evaluation_runs/baseline

# Final verification retains every repetition
PYTHONPATH=src uv run python -m rag.evaluation run --cases tests/fixtures/rag_eval/shoulder_supported_cases.json --output evaluation_runs/final --repetitions 3

# Focused API checks if models/contracts changed
uv run pytest tests/test_api_rag_contract.py -v
uv run mypy --strict src/api
uv run ruff check src/api
```

The runner returns exit 0 only when all required cases pass; 1 for evaluated quality failures; 2 for dataset/environment errors (report mixed outcomes too). The live pytest parametrization uses the same runner/scorer; it must not substitute mocked answers. Test retries never select the best output.

From `/home/fawad/projects/orthosight/web`, run `bun run build` and `bun run lint` if its contracts changed. From `/home/fawad/projects/orthosight/mobile`, export the actual OpenAPI schema to `tests/fixtures/openapi.json`, then run `bun run generate:api`, `bun run typecheck`, `bun run lint`, and `bun run test -- tests/api/contracts.test.ts`. Follow scoped subsystem instructions. Do not run unrelated full backend/native suites merely to repeat known unavailable checks.

## Execution and recovery rules

1. Before edits, identify the current branch, working changes, and applicable AGENTS.md. Preserve unrelated work. Use the current suitable checkout; create no parallel implementation streams.
2. Execute T01 through T09 in dependency order. Updating the checklist or finishing one task is not a reason to end implementation. During an implementation request, continue to the next authorized task.
3. Update `tasks/todo.md` after each task with commands, outcomes, and next action. Keep fixture/rubric changes, corpus changes, and production changes separately attributable.
4. Treat recorded failing acceptance tests as the intended red phase. Repair the demonstrated production gap; do not skip, xfail, delete assertions, or lower the denominator to obtain a green report.
5. On a failed service or command, capture the actual error, diagnose it, and perform bounded retries only when justified. Do not endlessly repeat an unavailable device/service check. Continue independent offline work.
6. If a source assertion requires clinical interpretation, record the exact assertion, competing interpretations, and why the PDF is insufficient. Do not invent authority or stall unrelated scorer/report work.
7. If interrupted or context is compacted, resume the first unfinished task using persisted artifacts. Do not regenerate the plan or erase baseline runs.
8. Stop an implementation run only at verified completion, an explicit user pause, an actual system/usage limit, or a concrete blocker after independent authorized work is exhausted. A stopped run must report: unfinished task IDs, last command/result, exact blocker, attempted remedies, saved artifacts, and the smallest action required to resume. If a skill explicitly requires a stop, quote and link that requirement; do not silently attribute it to the model.
9. Commits, pushing, deployment, clinical dataset changes, new condition support, production-index activation, and patient-facing phase-selection features are not required to complete this plan. Do not let an unrelated release/native-device prerequisite block backend evaluation.

## Implementation prompt for the next run

> Implement the six-case RAG evaluation in tasks/plan.md and track progress in tasks/todo.md. This is an implementation request; follow the plan through baseline, diagnosis, fixes, and final verification. Continue between tasks without asking for routine checkpoint approval. Preserve pre-fix results and frozen expectations. Do not weaken checks or claim live success from mocks. If one check is blocked, finish all independent work. Stop only when acceptance criteria are met or a concrete blocker remains after independent work is exhausted. If stopping incomplete, report exact task IDs, last command/error, blocker, attempted remedies, and required next action. Do not add other conditions or activate a production index.
