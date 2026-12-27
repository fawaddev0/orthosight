# GraphRAG implementation checklist

## 1. Label the first cases

- [ ] Use the adhesive capsulitis entries in [catalog.json](../rehab-dataset/catalog.json) and [pilot.json](../rehab-dataset/pilot.json). Label 10–15 synthetic cases with expected source passages, applicable scope and expected abstentions.
- [ ] Include both diagnosis tracks, an explicit phase, unknown phase, a referral case, and the unresolved specific wand movement. Include some questions that need protocol and technique evidence together.

**Done when** each case has a source-backed answer key or a documented reason for abstention.

## 2. Capture baseline retrieval

- [ ] Resolve the expected passages against Docling manifests and the baseline corpus. Record ingestion gaps separately from retrieval misses.
- [ ] Replay the cases through `rag.agentic_retrieval.retrieve_context` against the current retrieval path. Reuse scoring from `rag.retrieval_evaluation` where it fits. Its existing CLI exercises the standalone retriever, so adapt the harness for the serving baseline.

**Done when** the report records ranked parent IDs, expected IDs, latency and errors per case, plus the index build and code revision.

## 3. Build the pilot graph

- [ ] Load the two pilot files through typed models. Build an in-memory graph with stable claim and evidence IDs.
- [ ] Preserve exact diagnosis track, explicit protocol phase, care setting and claim status. Start with one scoped candidate plus its technique, precaution and evidence links. Reject dangling references and keep unresolved links out of candidate results.

**Done when** a local graph lookup returns the candidate and its verified source locators. A technique-only lookup cannot establish protocol applicability.

## 4. Add graph expansion

- [ ] Implement a local experimental retrieval path. Use the exact track, phase and baseline hits to seed a bounded traversal. Deduplicate returned evidence by parent and build ID.
- [ ] Return the evidence path and source locator. Exercise the referral, missing-phase, unresolved-link and protocol-scope cases.

**Done when** one synthetic case returns linked protocol and technique evidence, while the excluded cases return the expected abstention. Draft evidence stays internal.

## 5. Compare results and decide

- [ ] Run both methods on the same cases with the same context budget. Report evidence coverage, parent Recall@5, scope errors, citation validity and latency. Review gains and misses case by case.
- [ ] Repeat on held-out cases if the graph improves evidence coverage. Consider a clinician-reviewed internal trial only after the scope, provenance and referral checks pass.

**Done when** the report shows where graph expansion helped, where it failed, and whether a larger pilot is justified.
