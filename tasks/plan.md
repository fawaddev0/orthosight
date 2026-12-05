# Simple RAG evaluation for two supported conditions

Updated: 2026-12-01. This replaces the expanded T01–T09 plan. The previous plan and execution log are preserved in `tasks/archive/rag-evaluation-expanded-2026-12-01/`.

## Goal

Provide one command that runs six existing cases through the current RAG and reports what matched the supplied expectations, what was missing, and whether returned claims have source support.

The feature is complete when execution, scoring, and reporting work correctly, even when the RAG scores poorly. Improving the RAG is a separate follow-up based on the report. Passing evaluator unit tests and passing the six RAG cases are different results.

## Scope

Use only these cases from `/home/fawad/Downloads/shoulder_conditions_rag_eval.json`:

| Condition | Diagnosis ID | Cases |
|---|---|---|
| Frozen shoulder | 4810 | TC-04, TC-05, TC-06 |
| Nonoperative rotator cuff / impingement | 4820 | TC-17, TC-18, TC-19 |

Use the submitted expected exercises and precautions as the benchmark. They are user-supplied reference answers, not clinically validated facts. Include that qualification once in the report. Full PDF review and clinical home-use adjudication are not prerequisites to running or scoring this benchmark.

Preserve all expected items. Ambiguous matches are reported as uncertain; do not silently remove them or force a pass. Source-grounding checks concern the evidence actually used by the RAG and do not require independently verifying every reference answer first.

## Reuse existing work

The repository already has evaluation models, partial scoring, run/replay commands, captured outputs, six-case fixtures, and tests. Inspect and finish those pieces; do not rebuild a framework or restart the previous plan.

Preserve all existing artifacts and unrelated changes. Do not undo the phase/precaution or client changes already present. No further production RAG, API, web, mobile, diagnostic-data, or index changes are required for this feature. A small optional observation hook is allowed only if necessary to capture actual selected evidence without changing behavior.

## Three implementation steps

### 1. Prepare the six inputs

- Reuse the existing fixture and retain all original expected exercises and precautions for these six IDs.
- Build valid runtime requests using diagnosis plus the phase/context stated in each case. Use the optional phase field already implemented if available.
- Send only runtime inputs to the RAG. Expected answers, aliases, reference passages, and scoring instructions must not enter its generation prompt or influence retrieval.
- Remove the blanket requirement that all fixture assertions be source-verified before execution or comparison. Keep existing verification notes as report metadata.

Done when: fixture validation confirms exactly six unique case IDs and correct diagnosis mappings; generation inputs contain no reference answers.

### 2. Run the current RAG and compare results

- Execute each case once with the real existing retrieval, reranker, and generator. Capture returned exercises/precautions and the exact source sections selected for generation. Reuse current capture/replay support.
- Save each outcome immediately. Continue with the other cases after an individual error. Use bounded existing timeouts/retries; do not regenerate answers until they pass.
- Compare each original expected item to actual output. Use an isolated Gemini judging call with the supplied expected items, actual output, and selected evidence. Reuse the configured Gemini client/model; add no evaluation framework or new provider.
- The judge is a separate comparison step after generation. It must return structured per-item `matched`, `missing`, `contradicted`, or `uncertain` results with a short reason and the actual output text supporting a match. Evaluate every required part of a grouped item; partial coverage cannot count as a full match. Accept paraphrases while preserving movement direction, negation, numerical limits, and precautions.
- Validate judge output: exact expected item IDs, no duplicate or omitted judgments, and cited output text must actually appear in the generated response. Invalid judge output is a grading error, never a pass.
- Independently check literal provenance: cited section exists in actual selected evidence, quoted text occurs in that section, and cited book/page metadata agrees. Check instruction/dosage support where the existing evaluator can do so reliably. Label these literal checks accurately; passing them does not prove medical correctness.
- Missing precautions remain missing even if the source contains them. `insufficient_evidence` is recorded as an actual response, with expected exercises missing; it does not pass a positive case by avoiding unsupported claims.
- Report retrieved-versus-selected section IDs and source text for diagnosis. Do not invent a retrieval recall score from unverified PDF page mappings.
- Label model-judged semantic comparisons as automated estimates. Retain judge reasons and raw output for inspection. Ambiguous evidence/meaning is uncertain, not clinically adjudicated.

Done when: all six cases produce either an output plus item-level results, or an explicit execution/grading error. Source-review status never suppresses comparison of the supplied expectations.

### 3. Produce the report and verify the feature

- Write `results.json` plus a readable `report.md` in a new run directory; preserve previous runs. Allow replay/re-scoring saved captures without rerunning retrieval/generation. A semantic re-score may call the judge; reading existing scores must not.
- For each case, show expected items, actual exercises/precautions, matched/missing/contradicted/uncertain counts, coverage, provenance problems, and any errors.
- Exercise coverage = fully matched expected exercise items / all expected exercise items. Calculate precaution coverage separately. Uncertain/partial items stay in the denominator and do not count as matches. If execution or grading fails, show the affected score as unavailable rather than fabricating a zero or pass.
- Case status: PASS only if every expected item matches, provenance checks pass, and no contradictions or grading errors remain; FAIL for definite misses/contradictions/provenance failures; REVIEW for unresolved comparisons without definite failures; ERROR for execution/grading errors. Do not call this clinical approval.
- Add focused offline tests for six-case selection, grouped partial matches, wrong/negated answers, missing precautions, malformed judge output, source-check failures, per-case error continuation, and report/replay behavior. Mock services only in these evaluator unit tests.
- Perform one actual six-case run and document its real results. Reuse existing credential configuration and previously authorized service access. If service access is genuinely blocked, complete offline implementation and report the exact failed request/error without claiming live verification.

Done when: one command runs six cases, produces usable reports, and focused evaluator checks pass. Six RAG cases may legitimately FAIL or need REVIEW. Their failures are findings, not unfinished evaluator implementation.

## Commands

Run from `/home/fawad/projects/orthosight/backend`. Retain and repair the existing CLI rather than creating another entry point:

```bash
UV_CACHE_DIR=/tmp/orthosight-uv-cache PYTHONPATH=src uv run python -m rag.evaluation run --cases tests/fixtures/rag_eval/shoulder_supported_cases.json --output evaluation_runs/two-condition-check --repetitions 1

UV_CACHE_DIR=/tmp/orthosight-uv-cache PYTHONPATH=src uv run python -m rag.evaluation replay --run evaluation_runs/two-condition-check

UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run pytest tests/test_rag_eval_scoring.py -v
UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run ruff check src/rag/evaluation tests/test_rag_eval_scoring.py
MYPYPATH=src UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run mypy --strict --follow-imports=silent --explicit-package-bases src/rag/evaluation
```

Fix the current CLI's unconditional exit 2. Return 0 for fully passing evaluated cases; 1 for completed evaluation containing FAIL/REVIEW findings; 2 for execution, configuration, or grading errors. Exit 1 is a valid evaluation result, not evidence that the evaluator feature is unfinished. Reports must preserve mixed results.

## Removed from the previous plan

- No mandatory 39-assertion PDF/clinical audit before evaluating supplied answers.
- No requirement to make the RAG pass all cases to finish the evaluator.
- No requirement for three final runs or 18/18 passing outcomes.
- No production retrieval/filtering/prompt/model/corpus optimization in this task.
- No new API contracts, frontend/mobile changes, phase-selection UI, or native validation.
- No mandatory corpus migration, deep internal tracing at every stage, or benchmark platform.

Keep: six-case scope, real pipeline execution, honest per-item comparisons, source checks, saved outputs, and focused evaluator tests.

## Execution instructions

Complete the three steps using the existing code. Do not stop because the RAG performs badly or the supplied reference answers lack clinical verification. Those are report findings. Stop only at feature completion or a concrete external blocker after independent implementation work is exhausted. Keep `tasks/todo.md` current. Do not resume old T01–T09 acceptance gates.
