# Wrist simplification checklist

- [x] Inspect intake, Layers 1–4, elbow handoffs, backend and client routing, RAG mappings, and wrist tests.
- [x] Write the full refactor plan before implementation.
- [x] Add the wrist intake and silent safety handoff.
- [x] Merge red flags and verify shared neck, hand nerve, and thumb checks.
- [x] Send eligible wrist pain paths directly to Layer 3 and preserve downstream risk context.
- [x] Update contracts and run routing, graph, copy, and JSON checks.
- [x] Phase 2. Retire wrist Layer 2 and the unused FABQ dataset.
- [x] Phase 2. Reduce the thumb-side sequence to three active checks and fix the hand-tingling split.
- [x] Phase 2. Merge the stability and movement checks and verify silent Layer 4 handoffs.
- [x] Phase 3. Retire wrist QuickDASH gates, duplicate plans, and the unused QuickDASH dataset.
- [x] Phase 3. Keep the six-week prior-care check, duration check, and concise terminal plans.
- [x] Phase 3. Verify wrist graph integrity, safety, copy, terminal metadata, and client decision flows.

## Phase 1 verification

- Seven JSON files parsed without duplicate keys. The graph audit passed for fresh intake and the legacy entry points.
- Backend decision-tree, intake, and recommendation contract tests passed. HTTP tests covered all new route types. The safety audit exercised every flag, mixed urgency, and the under-18 route.
- Web decision-tree and mobile suites passed. The web fixtures now reflect wrist Layer 1. Both apps consume the direct Layer 3 handoffs through the API.
- New assessments skip wrist Layer 2. The loader still accepts its legacy entry points and the two legacy intake nodes. A saved assessment with an old graph may require a restart.

## Phase 2 verification

- Wrist Layer 2 was removed and Layer 3 dropped from 32 to 20 nodes. JSON syntax, graph reachability, and Layer 3 copy checks passed.
- Backend decision-tree and HTTP contract checks passed 185 tests. Web passed 257 targeted tests and type checking. Mobile passed 115 tests, type checking, and lint.
- Clinical study estimates are recorded for the examined maneuvers. The combined home checks have no separate accuracy estimates.
- The backend still accepts the shared questionnaire request format. Neither shoulder, elbow, nor wrist has an active FABQ node. Wrist Layer 4 retains QuickDASH and legacy context rules for Phase 3.
- Layer 4 compatibility entry points remain callable by ID. New carpal tunnel paths go directly to W4854 or W4857. A saved assessment containing removed nodes can require a restart.

## Phase 3 verification

- The wrist dataset dropped from 114 to 56 nodes across the project. Layer 1 went from 24 to 23, Layer 2 from 29 to 0, Layer 3 from 32 to 20, and Layer 4 from 29 to 13. Phase 3 alone reduced the wrist dataset from 72 to 56 nodes. Counts exclude shared intake.
- JSON syntax, graph reachability, and patient-copy checks passed. All wrist nodes are reachable from the normal intake. Tests verify every screening flag, mixed urgency, and the under-18 route.
- HTTP tests reach terminal results for all six condition groups without a questionnaire. All 19 terminal results have valid diagnosis payloads and exact clinical labels. Only the seven cataloged plans start retrieval. The contract tests use deterministic providers.
- Backend decision-tree and contract checks passed 207 tests. Web passed 267 decision-tree tests and type checking. Mobile passed all 118 tests, type checking, and lint.
- Full backend tests reported 236 passes and seven baseline RAG retrieval, generation, and PDF ingestion failures. The full web suite reported 287 passes and four baseline exercise tracker and overlay failures.
- Web offers RAG plan generation on the cataloged wrist results. Mobile shows the written care plans and retains its existing workout response format. Saved paths containing removed screens may require a restart.
