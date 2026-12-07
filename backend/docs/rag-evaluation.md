# Six-case RAG evaluation: prerequisite investigation

Investigation started 2026-12-01. No benchmark baseline or final live run has been recorded. The requested evaluation is not complete.

## Workspace and input integrity

Initial branch: `feat/rag-evaluation`, commit `af36049c65b8dd6458b8c5a71b966e58fd7706de`. The `tasks/` directory was already untracked; tracked files were clean.

| Input | SHA-256 |
| --- | --- |
| `data/layer1.json` | `aea7bca12cf781a261223517d992e907f0b4a0409c1d15c82bc118d509927293` |
| `data/layer2.json` | `10bf3aa637cfd353535459de89d0a59d3c0c0dae90d015d0d2c03616e9a63b1a` |
| `data/layer3.json` | `da5e73b9bec9a1d2d33bc758a06ae8c47dd612cf9c2d5c44590baae65b44edf4` |
| `data/layer4.json` | `70b0ec490623a4bafbf7c792a758107c0d41a3de1fd56167d6990399b32245ba` |
| Input case JSON | `08e3de7b0a8eb089347158138fdc8aa3f6c5f9522af69e24908a89616412735b` |
| Input PDF | `11faa5c2cae31c12b50e58b598029ce3946d8c5523661ae692ed759da8718c94` |

## Baseline environment

Python 3.15.2; uv 0.13.7; pytest 9.2.0; Pydantic 2.14.3; qdrant-client 1.20.0; google-genai 2.34.0; mypy 2.4.1; ruff 0.17.4. QDRANT_URL, QDRANT_API_KEY, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_WORKER_AI_TOKEN, and GEMINI_API_KEY are present in the environment or backend `.env`; presence does not establish validity. No secret values are recorded here.

The default uv cache was read-only. Setting `UV_CACHE_DIR=/tmp/orthosight-uv-cache` allowed commands to run. From `backend/`:

- `uv run pytest tests/test_rag.py -v`: 20 passed.
- `uv run mypy --strict src/rag`: exit 2, `src/rag/book_preprocessor.py:49: error: No parent module -- cannot perform relative import`.
- `uv run ruff check src/rag`: exit 1, 50 pre-existing errors. Full concise output saved temporarily at `/tmp/orthosight-rag-ruff-baseline.txt`; this file is not a durable artifact.

A read-only Qdrant request inside the network sandbox failed with `ResponseHandlingException [Errno -3] Temporary failure in name resolution`. The same request outside the sandbox succeeded: `physio_sections_active` alias was absent and the existing fallback `physio_v3` existed with 8,213 points. The pipeline therefore selects `physio_v3`. Alias state and corpus content can change; record them again for each actual run. No collection was modified. Cloudflare and Gemini service access has not yet been tested.

## Source inspection and open questions

The provided PDF has 171 pages. Dataset `pdf_pages` are consistently zero-based for the references checked: printed page 547 is PDF page 42 (one-based), not 43; printed page 567 is PDF page 62, not 63. The same offset was confirmed for printed pages 548–551, 565–566, 589, 591–592, 601 and 606–607. Do not copy the dataset page numbers as one-based provenance.

Printed page 548 discusses pain-free motion, progression, unweighted pendulums and stages I–II. Printed page 567 describes return-to-function progressions, including plyometrics if power is a desired outcome, and maximal-load eccentric training. The text describes patient/therapist contexts; whether individual activities are appropriate for unsupervised home use remains to be established. Stage-to-phase mappings and every individual expected concept still need independent source review; inspecting these examples is not full verification.

The indexed book named `Kisner` contains sections with page numbers that do not necessarily correspond to the supplied PDF's printed page numbering: for example, some indexed sections with page 589 concern chapter 18 rather than the supplied PDF's chapter 17. Page overlap alone is not evidence. Full text and section identifiers must be matched before using indexed provenance.

A read-only scan of all 3,401 `Kisner` points found exact phrases from relevant material, including unweighted pendulums in `Kisner|p519|1168` and posterolateral glide in `Kisner|p536|1216`. A phrase about increasing endurance from three to five minutes appeared in `Kisner|p537|1218`, whose section path is labeled postoperative despite containing the phrase. These phrase hits do not yet establish full assertion coverage or whether filtering drops them. Exact source passages and qualifiers still need review.

With short synthetic inputs, Cloudflare embedding returned a 384-dimensional vector, Cloudflare reranking returned one score, and Gemini token counting succeeded. These checks used network access outside the sandbox. They did not generate a plan or verify all model behavior. Full pre-existing lint output is preserved in `rag-evaluation-ruff-baseline.txt`.

## Draft offline harness (not a baseline)

Draft fixtures preserve 39 original grouped exercise and precaution assertions. Every assertion remains unresolved. The offline preflight returns dataset error status 2 and lists all 39 IDs; it does not call services or score model output. The case file removes optional diagnosis `nextSteps` from synthetic input to avoid leaking recommended exercises. Fixture and evidence hashes are not frozen. The scorer currently implements only reference validity, not the other five dimensions. The CLI implements only offline `preflight`, not `run` or `replay`.

Two source interpretation issues need resolution before assigning required home activities. Printed page 566 describes closed-chain resistance provided by a therapist; TC-18 groups this with home tasks and a three-minute target. The source also describes self-treatment separately. Whether an independently performed equivalent preserves that assertion is unresolved. Printed page 567 describes maximal-load eccentric work and plyometrics conditional on desired power as return-to-function progressions, without establishing unsupervised home suitability. TC-19 must not require or generate these as home instructions solely to satisfy the dataset. The alternative of excluding them also needs a source-backed reason and recorded correction. None of these claims has been adjudicated in the draft fixture.

From `backend/`, `UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run pytest tests/test_rag_eval_scoring.py tests/test_rag.py -q` passed 27 tests; `uv run ruff check src/rag/evaluation tests/test_rag_eval_scoring.py` passed. `MYPYPATH=src uv run mypy --strict --follow-imports=silent --explicit-package-bases src/rag/evaluation` passed. Offline preflight returned exit 2: unresolved assertions by case were 7, 7, 5, 6, 8 and 6 respectively.

## Capture implementation update

Offline capture/replay infrastructure now exists. `run` creates a new directory and records per-case results, reranked section text, selected prompt, raw generator response, pipeline log events, timings, configuration and input/code hashes when those stages complete. `replay` reads saved captures offline and can take `--cases` with an updated rubric, provided runtime inputs and phases are unchanged. Capture and replay currently return nonzero and label assertions `UNVERIFIED` or `NOT_SCORED`; they do not implement the complete six-dimension rubric. Qdrant's original 48 candidates, per-proposal rejection reasons, transient retry handling, complete outcome classification and full semantic support checks are not yet captured. A run is not a valid baseline until these limitations are resolved.

`tests/test_rag_eval_live.py` defines six opt-in live tests. Ordinary pytest excludes the `rag_live` marker. The tests deliberately cannot pass while scoring and reference review remain incomplete.

The command to capture a provisional baseline was submitted on 2026-12-01 but was **rejected by automatic approval review before execution**. The reviewer identified external transmission of synthetic clinical prompts and indexed book excerpts to Cloudflare and Gemini, and stated that this specific content egress needed authorization. No baseline directory or real case output was produced. Do not retry through a workaround. Explicit user approval for this external transmission is needed before requesting a new review. Source review and offline evaluator work can continue independently.

Candidate PDF excerpts for TC-04-precaution-02, TC-17-exercise-02 and TC-17-precaution-02 are recorded in `source_evidence.json`; they are still unresolved pending complete applicability and indexed-equivalence review. No assertion was promoted to verified.

## Provisional pre-fix live capture

With explicit user authorization for external transmission, the original production pipeline was captured in `evaluation_runs/baseline` (ignored/private), six cases, one repetition. This is provisional: references and the complete scoring rubric remain unresolved. `replay --run evaluation_runs/baseline` reproduced the recorded JSON report exactly. Results:

| Case | Status | Evidence |
| --- | --- | --- |
| TC-04 | UNVERIFIED | Four exercises; all four instructions dropped by production validation; controlled-motion glides appeared in protection context. |
| TC-05 | ENVIRONMENT_ERROR | Gemini 503 UNAVAILABLE. |
| TC-06 | ENVIRONMENT_ERROR | Gemini 503 UNAVAILABLE. |
| TC-17 | UNVERIFIED | One pendulum exercise. |
| TC-18 | ENVIRONMENT_ERROR | Gemini 503 UNAVAILABLE. |
| TC-19 | UNVERIFIED | One pendulum exercise despite return-to-function context. |

All three frozen-shoulder cases used identical retrieved and selected sections. All three rotator-cuff cases also used identical sections. Phase was supplied in synthetic context but absent from retrieval, demonstrating the phase-retrieval gap. The output schema has no precautions; the dropped TC-04 instructions establish a separate validation loss. Remaining assertion-level causes cannot be claimed until references and full scoring are verified. The baseline runner did not retry 503 errors; later captures use a single bounded transient retry and must be compared as a distinct configuration.

Saved SHA-256: manifest `e4277e6a110beac91c7360afa682a8c0f517aa21262da50e67c46ea84feea699`; cases `f1a33b8df45f615617694dcb4bc5732a096ffdfcce76b7e0cc74b8f9406f0896`; evidence `17a42cd32cae526ad5cb57d71743f4443e95edbbe70b7be2b76ddac56edb5be8`; report `2aec0dd42891043e6629bb9bfe71a09ece0d761e831023310b17ecf37ffdd317`.

## Intermediate live comparisons and source review

`evaluation_runs/phase-v1` captured six unverified plans with phase text appended to the legacy query. Frozen-shoulder plans still returned the same four exercise names across all phases. The legacy rotator-cuff query contained protection-specific exercise names, so simply appending phase terms left an acute-phase bias. A later revision uses a condition-only base plus phase-specific intent for explicitly phased requests, while omitted phase preserves the original query.

`evaluation_runs/phase-v2` captured the revised query and precaution schema. Four cases returned insufficient evidence; two returned one exercise and one precaution each. Both returned `Passive joint mobilization techniques`, which the source describes as clinician-applied mobilization rather than a home instruction. A regression test now rejects that activity while retaining explicitly named self-mobilization. These are intermediate outcomes, not final quality passes.

The TC-19 phase-v2 trace demonstrates a corpus/filter problem: `Kisner|p537|1219` contains conservative return-to-function text interleaved with surgical material under a postoperative heading. The whole-section safety filter rejects it. This indexed text is not safely separable merely by removing a keyword: its paragraph order mixes surgical indications, conservative training, and procedures. A source-verified corpus repair or other safe boundary is still needed; the production alias has not been changed.

TC-17-precaution-02 is now verified against printed page 565/PDF page 60 and indexed section `Kisner|p535|1213`. Replaying the preserved baseline with this reviewed assertion shows its supporting excerpt reached the generation context at rank 2. The original response had no precaution field. The other 38 grouped assertions remain unresolved. The case fixture version used for the baseline remains preserved within its run directory.

## Three-repetition comparison (not a passing final result)

Each row is a real outcome from the same capture; all remain `UNVERIFIED` under the captured rubric. Counts are returned exercises and precautions, not coverage scores. Later offline source review must be replayed separately.

| Run | Case | Plan status | Exercises | Precautions | Seconds |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | TC-04 | ready | 4 | 2 | 9.2 |
| 1 | TC-05 | insufficient_evidence | 0 | 1 | 6.9 |
| 1 | TC-06 | insufficient_evidence | 0 | 1 | 13.4 |
| 1 | TC-17 | ready | 4 | 1 | 9.2 |
| 1 | TC-18 | insufficient_evidence | 0 | 0 | 5.6 |
| 1 | TC-19 | insufficient_evidence | 0 | 0 | 2.6 |
| 2 | TC-04 | ready | 4 | 2 | 11.0 |
| 2 | TC-05 | insufficient_evidence | 0 | 1 | 7.2 |
| 2 | TC-06 | insufficient_evidence | 0 | 1 | 7.9 |
| 2 | TC-17 | ready | 4 | 1 | 7.1 |
| 2 | TC-18 | insufficient_evidence | 0 | 0 | 7.0 |
| 2 | TC-19 | insufficient_evidence | 0 | 0 | 2.4 |
| 3 | TC-04 | ready | 4 | 2 | 7.6 |
| 3 | TC-05 | insufficient_evidence | 0 | 1 | 9.9 |
| 3 | TC-06 | insufficient_evidence | 0 | 1 | 6.2 |
| 3 | TC-17 | ready | 4 | 1 | 64.1 |
| 3 | TC-18 | insufficient_evidence | 0 | 0 | 5.5 |
| 3 | TC-19 | insufficient_evidence | 0 | 0 | 3.3 |

No repetition meets the 18/18 contract. Seven of 39 original grouped assertions are now individually verified; 32 remain unresolved. Exercise coverage and phase compliance are not completely scored. Literal grounding checks are diagnostic and cannot establish semantic or clinical support. Existing source and generated-answer results must not be used as evidence of clinical suitability.

The reviewed replay establishes that the two verified TC-17 precaution excerpts reached selected context in all three runs, but the exact verified unweighted precaution was not returned. TC-18’s verified winging precaution did not reach selected context and was not returned in any of the three runs. Protection-phase TC-04 still produced self-mobilization glides drawn from a later-motion section. Until phase-specific evidence selection and validation are repaired, those outputs are not suitable to treat as successful home plans.

Final-v2 artifact SHA-256: manifest `1cac9906daa019333defc9405d821a9c7b1a1ab76ba98b795a0d11d173b746be`; cases `a757804f6a23bfde3b76ce258dec406618566433387eebdf3e606e2a9fc9261c`; evidence `8cd821e3ddc32f71bee13b76dc65273f671858cb4541d795af0efe933aa45cbc`; report `52d280350496611d37ee4735d379907f5bf6ad2123b0347cc7032a744029cd5c`. Raw cases, traces, prompts and outputs remain ignored under `backend/evaluation_runs/`.

Reproduction from `backend/`, with authorized network access and environment credentials:

```bash
PYTHONPATH=src UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run python -m rag.evaluation replay --run evaluation_runs/baseline
PYTHONPATH=src UV_CACHE_DIR=/tmp/orthosight-uv-cache uv run python -m rag.evaluation replay --run evaluation_runs/final-v2 --cases tests/fixtures/rag_eval/shoulder_supported_cases.json
```

The test client’s thread portal hung in this environment. HTTP validation was subsequently exercised through `httpx.ASGITransport` with the thread-pool dispatch replaced only in the test; actual concurrent HTTP dispatch remains unverified.

## Two-condition evaluation command

The simplified evaluator runs six cases for diagnoses `4810` and `4820`, then compares each supplied exercise and precaution against the generated response. Run from `backend/`:

```bash
UV_CACHE_DIR=/tmp/orthosight-uv-cache PYTHONPATH=src uv run python -m rag.evaluation run --cases tests/fixtures/rag_eval/shoulder_supported_cases.json --output evaluation_runs/my-run --repetitions 1
```

Choose a new output directory for each run. `results.json` holds detailed results; `report.md` summarizes each case. Each capture also includes selected evidence and raw generated output. Saved captures and reports are ignored by Git. To read saved judgments without external calls:

```bash
UV_CACHE_DIR=/tmp/orthosight-uv-cache PYTHONPATH=src uv run python -m rag.evaluation replay --run evaluation_runs/my-run
```

Add `--regrade` to call Gemini again on the saved output, without rerunning retrieval or generation. The comparison judge is a separate model call and receives the supplied benchmark answers, the generated plan and the selected source text. Expected answers never enter the RAG generation request. Model judgments are estimates, and the supplied reference answers are not clinically validated. Citation checks verify literal membership and metadata, not clinical suitability. Return codes: 0 means every case passed, 1 means at least one failed or needs review, and 2 means an execution or grading error occurred. A low evaluation score is an evaluation result, not a broken evaluator.

The sandboxed run `evaluation_runs/two-condition-check` captured six service errors: Cloudflare Workers AI requests failed. No RAG quality score was produced. An unsandboxed retry was rejected by automatic approval review because synthetic cases and retrieved source excerpts would be sent to the configured external services; a successful live run remains unverified.

## Current generation provider (2026-12-07)

Recommendation generation and live evaluation now use Cloudflare Workers AI
`@cf/google/gemma-4-26b-a4b-it`. Configure `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_WORKER_AI_TOKEN`; optional `CLOUDFLARE_GENERATION_MODEL` overrides the
model. Gemini credentials are no longer required. Earlier captures above retain
their original provider metadata and must not be treated as Gemma evaluations.

Generation requests use system/user messages and a JSON schema. The existing
source-name, quotation, dosage, and precaution validation still applies. Prompt
budget checks use a conservative UTF-8 byte estimate plus message overhead,
not an exact model tokenizer. Temporary HTTP failures receive at most three
attempts; exhausted temporary failures return HTTP 503 with Retry-After.

Model/API reference: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/
