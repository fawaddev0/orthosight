# Six-case RAG evaluation task list

Plan: `tasks/plan.md`. Created 2026-12-01.
Implementation status: draft fixtures and reference-only preflight exist. Full scorer, live runner, replay, baseline, and production fixes remain unfinished. Apply the execution correction at the top of `tasks/plan.md`: unresolved reference review does not block implementing or running capture/replay; it blocks validated quality passes.

## T01 — Source and environment prerequisites
- [ ] Record working-tree state, runtime versions, and immutable layer hashes.
- [ ] Run focused existing RAG tests and capture baseline lint/type diagnostics.
- [ ] Verify six PDF references and read-only corpus/service access; record missing prerequisites without secrets.
- Acceptance: prerequisites and dataset/environment problems are explicitly documented.
- Verify: `uv run pytest tests/test_rag.py -v`; `uv run mypy --strict src/rag`; `uv run ruff check src/rag`; inspect source references.
- Files: `backend/docs/rag-evaluation.md`. Dependencies: none.

## T02 — Verified fixtures
- [ ] Create exactly TC-04/05/06/17/18/19 with supported diagnosis IDs, explicit phases, and synthetic inputs.
- [ ] Add exact evidence provenance and source-verified required/alternative concept rules; record unresolved assertions.
- [ ] Validate and freeze fixture hashes; prove runtime inputs contain no expected answers.
- Acceptance: every required assertion is verified or explicitly unresolved, never silently omitted.
- Verify: fixture/schema tests and focused static checks.
- Files: two `backend/tests/fixtures/rag_eval/` JSON files, `evaluation/__init__.py`, `evaluation/models.py`, `test_rag_eval_scoring.py`. Dependency: T01.

## T03 — Independent scorer
- [ ] Write failing scorer tests for incorrect citations, exercise coverage, dosage, restrictions, phase, precautions, and alternatives.
- [ ] Implement deterministic scoring and precise assertion-level diagnostics.
- [ ] Verify empty/incorrect outputs cannot pass and no production validation helper acts as the correctness oracle.
- Acceptance: correct controls pass; corrupted controls fail for the intended reason.
- Verify: `uv run pytest tests/test_rag_eval_scoring.py -v`.
- Files: `evaluation/scoring.py`, `evaluation/models.py`, scorer tests. Dependency: T02.

## Checkpoint A
- [ ] Fixtures and scorer verified; continue to baseline capture without tuning production behavior.

## T04 — Live runner and untouched baseline
- [ ] Implement preflight/run/replay CLI and six explicitly opted-in live pytest cases using the same runner.
- [ ] Capture all actual pipeline stages, raw/final output, configuration, checksums, and failure reasons with bounded retries.
- [ ] Save an immutable six-case baseline; verify replay reproduces scores and one error does not lose other outcomes.
- Acceptance: every case appears; dataset, environment, and quality failures are distinguished.
- Verify: runner error/replay tests; one complete live six-case baseline where services are available.
- Files: `evaluation/runner.py`, `evaluation/__main__.py`, live tests, pytest configuration, ignore rules; optional trace hook in a separate small slice. Dependency: T03.

## T05 — Evidence-backed failure analysis
- [ ] Trace every failed assertion to its earliest failing stage.
- [ ] Record demonstrated gaps, supporting artifacts, regression tests, and unresolved investigations.
- Acceptance: proposed fixes correspond to observed failures; baseline/rubric preserved.
- Verify: inspect per-case failure report against saved trace.
- Files: `backend/docs/rag-evaluation.md`. Dependency: T04.

## Checkpoint B
- [ ] Baseline and causes saved; continue to demonstrated fixes.
- [ ] If live work is blocked, document the exact blocker and finish independent offline tasks.

## T06 — Phase-aware retrieval and demonstrated filtering gaps
- [ ] Write failing phase/legacy compatibility and conservative-versus-postoperative regression tests.
- [ ] Add optional phase input and phase-aware retrieval without benchmark-specific answers.
- [ ] Repair only demonstrated filtering/context/corpus losses while preserving home-use exclusions and the production alias.
- Acceptance: proper phase evidence, legacy compatibility, and surgical distractor exclusion verified.
- Verify: targeted regressions, RAG tests, and affected live cases.
- Files: retriever, generator/request model, focused RAG/evaluation tests. Dependency: T05.

## T07 — Precautions and generation coverage
- [ ] Write failing tests for evidence-bearing precautions and observed output/validation losses.
- [ ] Add supported precaution records and repair demonstrated coverage/limit issues without invented prescriptions.
- [ ] Confirm unsupported quotes, dosage, phase violations, and contradictory instructions still fail.
- Acceptance: required source-backed content is expressible and validated; rubric unchanged.
- Verify: focused regression/scorer tests and affected live cases.
- Files: generator, RAG tests, relevant evaluation schema/scorer updates. Dependencies: T05 and T06 where applicable.

## T08a — API and web contract
- [ ] Verify new optional request fields, precaution response fields, and legacy callers through focused API tests.
- [ ] Synchronize web interfaces with actual OpenAPI models.
- Acceptance: backend contract tests and existing web build/lint pass for touched code.
- Verify: `uv run pytest tests/test_api_rag_contract.py -v`; scoped API static checks; `bun run build`; `bun run lint` in web.
- Files: API contract tests, web interfaces, docs. Dependency: T07.

## T08b — Mobile contract
- [ ] Export actual OpenAPI snapshot and regenerate mobile types.
- [ ] Extend boundary-validation tests for precaution records and existing valid responses.
- Acceptance: schema/type parity, boundary checks, mobile lint/typecheck verified.
- Verify: `bun run generate:api`; `bun run typecheck`; `bun run lint`; `bun run test -- tests/api/contracts.test.ts` in mobile.
- Files: schema snapshot, generated types, boundary validator, API contract tests. Dependency: T08a.

## Checkpoint C
- [ ] Demonstrated fixes and contract compatibility verified; proceed to final live comparison.

## T09 — Final verification
- [ ] Run all six cases three times with the same final configuration; preserve all 18 outcomes.
- [ ] Produce before/after results, causes, fixes, corpus/config changes, and exact reproduction commands.
- [ ] Verify applicable regression/static checks, unchanged clinical dataset hashes, and no answer leakage or weakened expectations.
- Acceptance: 18/18 final live results pass; all required focused checks verified. Otherwise record specific unfinished criteria.
- Verify: final CLI run, replay, focused RAG/scorer/API/contract checks, diff review.
- Files: sanitized evaluation docs, ignored raw artifacts, this checklist. Dependencies: T06–T08b.

## Execution log

Implementation must append dated entries containing task ID, commands, outcomes, artifact paths, blockers, and next action. Checkpoints are continuation points, not automatic approval requests. Do not check a task complete without its acceptance evidence.

### 2026-12-01 — T01 investigation (in progress)

- Preserved initial branch and input/layer hashes in `backend/docs/rag-evaluation.md`. Existing untracked `tasks/` files were present before work.
- `UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run pytest tests/test_rag.py -v`: 20 passed. Default uv cache was read-only; writable temporary cache resolved it.
- `UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run mypy --strict src/rag`: failed on pre-existing relative import in `book_preprocessor.py:49`. `uv run ruff check src/rag`: 50 pre-existing errors. Concise diagnostics: `/tmp/orthosight-rag-ruff-baseline.txt` (temporary).
- Credential presence checked as booleans. Sandboxed Qdrant request failed DNS; read-only request outside sandbox succeeded. Alias absent; fallback `physio_v3` exists, 8,213 points. No index changes made.
- Input dataset's PDF references use zero-based page numbers. Source verification and exact indexed evidence matching remain unfinished; indexed Kisner page numbering differs from the supplied PDF. No case fixture or live baseline exists.
- Next: finish six-case evidence and index inspection, test generator/embedding service access, then complete T01 and proceed in order without changing production behavior before the baseline.
- Subsequent read-only scan covered all 3,401 indexed `Kisner` points and found several exact source phrases, including a relevant return-to-function phrase under a postoperative section label. This establishes neither complete coverage nor filter behavior; source assertions remain unresolved.
- Outside sandbox, short synthetic Cloudflare embedding and reranking requests and Gemini token count succeeded. Their outputs were counts only; no case output or baseline was generated. Full baseline lint diagnostics copied to `backend/docs/rag-evaluation-ruff-baseline.txt`.

### 2026-12-01 — T02/T03 partial offline work

- Added draft six-case fixture with all original exercise and precaution assertions preserved and marked unresolved. Runtime diagnosis records come from `DecisionTree`; optional `nextSteps` are removed because they contain exercise answers. Evidence file records candidate corrected PDF page numbers only, not verified excerpts. Neither fixture is frozen or suitable for a live quality score.
- Added typed case models and a conservative reference-validity gate. Four offline tests pass; they verify six distinct IDs, duplicate rejection, unresolved references fail, and verified assertions require evidence. T02 and T03 remain incomplete: individual source review, grouped concepts, independent response scoring, and corrupted-output controls remain.
- `uv run pytest tests/test_rag_eval_scoring.py -q`: 4 passed; `uv run ruff check src/rag/evaluation tests/test_rag_eval_scoring.py`: passed. Initial isolated mypy command failed to find namespace imports; retry with `MYPYPATH=src` and `--explicit-package-bases` started. No baseline or production changes made.
- Added draft evidence inventory, offline source-validity preflight and checks for assertion inventory and synthetic context. Preflight is deliberately partial and returns dataset error status 2 for all 39 unresolved assertions; it is not a live baseline. `uv run pytest tests/test_rag_eval_scoring.py tests/test_rag.py -q`: 27 passed; focused Ruff and namespace-aware strict mypy checks passed. `run`, `replay`, complete scoring, and live tests do not exist.
- Printed page 566 describes therapist-provided resistance in TC-18's grouped stabilization expectation; printed page 567 describes TC-19 maximal-load work and conditionally appropriate plyometrics without establishing unsupervised home suitability. Competing interpretations and remaining review are recorded in `backend/docs/rag-evaluation.md`. Do not resolve by removing expectations or weakening exclusions.
- Next: complete evidence verification and clinically unresolved home applicability, freeze fixtures, implement the remaining scorer controls, then live baseline and failure-driven fixes in task order.

### 2026-12-01 — Execution dependency correction

- Audited the stopped attempt: CLI choices contain only `preflight`; `runner.py` only checks reference status; `scoring.py` only lists unresolved assertions. Real capture and replay have not been implemented. Existing passing tests do not establish six-case RAG quality.
- Corrected the plan's dependency gate. Source review continues, but T03/T04 infrastructure and real six-case capture can proceed with explicit `UNVERIFIED` reference results. No expectation or final passing standard was weakened.
- Next implementation action: build independent scorer controls, real execution, replay, and a durable provisional six-case baseline, while resolving source assertions individually. Isolate TC-18/TC-19 applicability questions instead of stopping all work.
- This correction changes planning/status documents only; it does not claim the unfinished software or evaluation is complete.

### 2026-12-01 — T03/T04 partial scorer and provisional runner

- Added opt-in six-case live tests, capture CLI, per-case files, frozen case/evidence snapshots and model/code/configuration hashes; added replay with optional revised rubric and runtime-input equality checks. A synthetic offline capture verifies continuation after one error, replay consistency and incomplete-run detection. Raw run directories are ignored by Git. This is partial T04: full candidate/proposal traces, retries, Markdown reports, exact exit semantics and live acceptance remain open.
- Added independent literal citation/instruction/dosage controls, exact alternative matching, and reference-aware ranked/selected evidence checks. Unresolved assertions remain `UNVERIFIED`; service errors report retrieval `NOT_EVALUATED`. Full scoring, verified grouped concepts, semantic support and contradiction controls remain open. T03 is not complete.
- Added three candidate PDF excerpts to `source_evidence.json`, without claiming verification or removing any expectation. Fixture reference review remains open.
- Focused checks: `UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run pytest tests/test_rag_eval_scoring.py tests/test_rag.py tests/test_rag_eval_live.py -q`: 34 passed, six live tests deselected as configured. Focused Ruff and namespace-aware strict mypy pass.
- Provisional baseline command was rejected by automatic approval review before execution: external egress of synthetic clinical prompts and indexed book excerpts to Cloudflare and Gemini requires specific user authorization. No baseline was created. Do not bypass the rejection; ask for explicit authorization for that transmission after independent work. Next: complete offline scorer and trace instrumentation, source review, then request and record an authorized baseline.
- Follow-up: integrated selected-context literal grounding diagnostics into capture and replay, added synthetic unsupported-extra and service-error controls, and added replay with updated rubric while rejecting changed runtime inputs. Latest focused run: 35 passed, 6 live tests deselected; focused Ruff and strict mypy pass. Literal checks alone do not establish semantic grounding or complete T03.

### 2026-12-01 — T04/T05 provisional live baseline; T06 in progress

- User authorized sending synthetic case prompts and retrieved excerpts to Cloudflare and Gemini. `evaluation_runs/baseline` captured all six original pipeline cases; replay reproduced the report. Three cases returned unverified plans and three encountered Gemini 503 errors. Baseline is provisional and retained unchanged; hashes and per-case details are in `backend/docs/rag-evaluation.md`.
- Baseline showed identical retrieval within each condition across all phases, protection-phase TC-04 receiving controlled-motion glides, TC-19 receiving only a pendulum exercise, and four dropped TC-04 instructions. These are observed pipeline behaviors, not claims that unresolved reference assertions fail.
- Added optional phase field and phase-specific query intent with backward-compatible omitted phase behavior. Two tests failed before the fix; focused RAG tests pass afterward. Runner forwards explicit fixture phase. Added one bounded retry for transient timeouts/429/5xx, with attempt traces; offline test passed. `evaluation_runs/phase-v1` started to assess this change separately.
- T06 remains incomplete pending live comparison, phase safety review and contract synchronization. T07–T09 remain open. Next: inspect phase-v1 results, implement evidence-bearing precautions and contract synchronization; continue source/scorer work.
- `phase-v1` completed with six unverified outputs. Appending phase intent to the legacy query still returned identical frozen-shoulder exercises. Revised explicit-phase queries now start from condition-only terms to avoid anchoring later phases to acute exercises; omitted-phase legacy queries remain unchanged.
- `phase-v2` completed with four insufficient-evidence outcomes and two plans containing a clinician-applied passive joint mobilization. Added a failing regression and a narrow rejection for that technique, with a self-mobilization compatibility test. `safety-v3` is running separately.
- TC-19 trace shows indexed `Kisner|p537|1219` mixes conservative return-to-function material with surgical material under a postoperative heading; the whole-section filter rejects it. Do not simply remove the exclusion: safe corpus/boundary repair remains open.
- Verified TC-17-precaution-02 against printed page 565/PDF page 60 and indexed `Kisner|p535|1213`; 38 assertions remain unresolved. Baseline replay with reviewed references finds the excerpt at rank 2 in selected context; no precaution existed in the original response.
- Added optional phase and source-evidenced precaution schema, legacy diagnosis tuple JSON handling, web contract types, mobile OpenAPI regeneration and precaution boundary validation. Focused API model/route contract test passes; real in-process HTTP `TestClient` and ASGI valid-route tests hung, so HTTP transport remains unverified. Web build/lint pass (one existing fast-refresh warning); mobile typecheck/lint and contract tests pass. Core suite: 23 passed. T06–T08 remain incomplete pending live and complete contract/scorer verification.
- Three final-v2 repetitions finished and all 18 outcomes were preserved; all remain UNVERIFIED and do not pass. Counts, timings, checksums, reviewed findings and reproduction commands are in `backend/docs/rag-evaluation.md`. Cases TC-05, TC-06, TC-18 and TC-19 returned insufficient evidence in every repetition. TC-04 still returned later-phase glides for protection. TC-17 reached two verified precaution passages but omitted the verified unweighted precaution; TC-18 missed its verified winging precaution at retrieval and output.
- Four of 39 original grouped assertions now have source and indexed evidence; 35 remain unresolved. Added scorer controls requiring every evidence fragment and checking cited book/pages. `Kisner|p575|1314` supports an empty-can warning but lacks the PDF's anterior-tilt explanation, so TC-18-precaution-01 remains unresolved; do not silently omit that qualifier. Qdrant direct parent-id filter failed because the field lacks an index; a read-only scan through the existing book index succeeded. No collection was modified.
- Latest focused backend run: 76 passed. Strict mypy for API, decision tree and evaluator passed; scoped Ruff passed after import formatting. Web build/lint and mobile typecheck/lint/contracts passed. HTTP request validation now passes with ASGI transport and test-only inline dispatch; the actual threaded transport remains unverified due the recorded hang.
- Exact unfinished IDs: T01–T07, T08a, T08b, T09. Needed: finish assertion/source and grouping review; complete the six-dimensional independent scorer and trace/replay details; repair source/corpus boundaries and phase-safe output without weakening exclusions; rerun targeted tests and three final live repetitions until all 18 pass. The preserved runs document current failure, not completion.

### 2026-12-01 — Continued source review and replay

- Verified TC-04-exercise-02 with explicit ball/rag alternatives and all movement directions; verified TC-05-exercise-01 and TC-18-exercise-01 with exact PDF/index fragments. Seven grouped assertions are now verified; 32 remain unresolved. Added explicit concept-group model and offline `all`/`any` controls. Full exercise and semantic scoring remains unfinished.
- Saved `evaluation_runs/reviews/baseline-reviewed-v2.json` and `final-v2-reviewed-v2.json` by replaying immutable captured responses with the updated rubric. TC-04-exercise-02 evidence reached the final-v2 prompt but was not independently scored; TC-05-exercise-01 and both verified TC-18 assertions missed final-v2 context. The verified TC-17 unweighted precaution reached context but was omitted as a precaution, even though the exercise quote contains the restriction.
- Qdrant read-only corpus inspection found indexed `Kisner|p537|1218` interleaves return-to-function material and postoperative content. Safe source segmentation and home applicability remain unresolved. No index was changed.
- Next: implement complete exercise/precaution scoring and phase validation, resolve 32 source assertions, and repair demonstrated retrieval/generation gaps before another final comparison.

### 2026-12-01 — Continued scorer safeguards

- Added conservative exact-alias exercise scoring and an independent source-text check for verified aliases. Empty aliases and aliases absent from the recorded excerpts are rejected. This does not establish semantic equivalence or complete grouped scoring.
- `PYTHONPATH=src .venv/bin/pytest -q tests/test_rag.py tests/test_rag_eval_scoring.py tests/test_api_rag_contract.py`: 58 passed. `.venv/bin/ruff check src/rag/evaluation tests/test_rag_eval_scoring.py` and namespace-aware strict mypy for `src/rag/evaluation`: passed.
- T01–T07, T08a, T08b and T09 remain open under their acceptance criteria. The latest preserved live runs remain UNVERIFIED; the current changes have not received a new final live run. Next: adjudicate remaining source assertions, implement grouped and phase/restriction scoring, address demonstrated phase-safe generation and then repeat full verification.
