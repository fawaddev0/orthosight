# Elbow simplification checklist

- [x] Inspect intake, elbow Layers 1–4, engine, API clients, RAG mappings, and decision-tree test coverage.
- [x] Write the cross-layer plan before editing implementation.
- [x] Add elbow intake and make the Layer 0 handoff silent.
- [x] Consolidate safety checks and route all five hotspots after triage.
- [x] Add three complete diagnoses and a cubital-tunnel severity question.
- [x] Skip Layer 2 on new elbow assessments using silent handoffs.
- [x] Update affected contracts and run JSON, decision-tree, and client checks.
- [x] Phase 2. Retire elbow Layer 2 and its FABQ routes. Preserve wrist FABQ.
- [x] Phase 2. Condense Layer 3 to seven self-test nodes and merge duplicate outcomes.
- [x] Phase 2. Verify Layer 4 handoffs and update web and mobile fixtures and route tests.
- [x] Phase 3. Delete elbow QuickDASH entries and duplicate plans. Keep wrist QuickDASH.
- [x] Phase 3. Use the 12-week exercise timeline and four concise Layer 4 results.
- [x] Phase 3. Verify all terminal diagnosis payloads, RAG labels, and plan eligibility.
- [x] Phase 3. Run the decision-tree audit and backend, web, and mobile suites.

## Phase 1 verification

- JSON syntax, Layer 1 patient copy, graph reachability, engine type checking, lint for the changed engine file, and diff whitespace checks passed.
- Backend unit tests reported 95 passes and one failure. The failing shoulder and wrist audit still references retired node `4300` and fails on the original checkout. The updated graph audit passes.
- FastAPI's request handler passed all 16 intake cases and seven decision routes with typed requests and serialized responses. TestClient timed out on both the original checkout and the working tree. Full HTTP integration remains unverified.
- Mobile passed 107 tests, type checking, and lint. Web reported 328 passes and 13 failures, matching the original checkout. Failures cover missing `ResizeObserver`, movement instruction expectations, and exercise tracking.
- Decision-tree package lint also reports a pre-existing `RUF022` in the package export list.

## Phase 2 verification

- All 118 backend unit tests passed. JSON, patient copy, graph reachability, strict engine type checking, and lint on changed engine files passed.
- API handler checks passed for both elbow paths, the handoff schema, and wrist FABQ.
- Mobile passed 109 tests, type checking, and lint. Web passed 298 tests and type checking. Its 13 baseline failures persisted, and the parity script still flags the pre-existing difference between the generated web and mobile API types.
- The outer stretch-positive branch uses three pain checks plus the final wrist strength check. This follows the requested transitions.
- The inner loading check routes pain or tenderness directly to wrist strength. Ring or little finger symptoms at either inner movement check route to in-person assessment.

## Phase 3 verification

- The elbow datasets went from 92 to 45 nodes across the three phases. Layer 1 went from 26 to 25, Layer 2 from 20 to 0, Layer 3 from 32 to 13, and Layer 4 from 14 to 7. Phase 3 alone reduced the elbow datasets from 52 to 45. These counts exclude the shared intake file.
- JSON parses without duplicate keys. The graph has no broken targets, cycles, or orphan nodes. Patient-facing elbow copy passed the banned-word and em-dash audit.
- Backend decision-tree and HTTP contract checks passed 152 tests. The HTTP scenarios cover the five conditions, both referral tiers, under-18 triage, the 12-week branch, and exact metadata for all 17 terminal elbow results. The plan tests use deterministic retrieval and generation fixtures. They verify that only the two tendon home plans start retrieval.
- Web passed all 284 decision-tree tests and type checking. Mobile passed all 113 tests, type checking, and lint.
- The full backend suite reported 181 passes and seven baseline failures in RAG retrieval, evidence generation, or PDF ingestion. The full web suite reported 304 passes and four baseline failures in exercise tracking and overlay tests. The cross-client parity script still flags the pre-existing mismatch between the mobile and web exercise-plan schemas.

## Compatibility

- Saved elbow assessments containing retired or changed nodes can require a restart through the existing replay check.
- Mobile displays the written elbow guidance. Web offers RAG workout generation for the two cataloged tendon results. The mobile workout client still uses its existing response format.
