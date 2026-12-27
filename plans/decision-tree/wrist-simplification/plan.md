# Wrist decision-tree simplification

## Repository findings

- The backend is the shared graph engine. It validates same-layer edges and declared handoffs. Web and mobile render the profile and answer payloads it returns. Web follows visible diagnosis handoffs automatically, while mobile can display them. The elbow refactor skips bridge results in the API, which works for both clients.
- The clients can carry body-map details to the legacy intake. Their controllers already drop those details when the destination is a profile outside the legacy and shoulder paths. Keep the shared figure selection for navigation.
- Wrist Layer 2 currently supplies questionnaire and history-based care flags. Layer 4 still reads the history and flags. The new grouped metabolic or thyroid history must preserve conservative care routing without recording diabetes or thyroid disease individually.
- The RAG catalog maps terminal care IDs and retrieval derives its label from the diagnosis clinical name. Phase 1 changes wrist routing only. The existing home care and referral metadata in Layers 3 and 4 remains relevant.
- The intake contract, API tests, graph audit, saved-path replay, and client fixtures reference parts of the old flow. Keep the legacy intake and wrist Layer 2 addressable in Phase 1 because existing readers and tests exercise those IDs. Direct new assessments through the dedicated intake.

## Phase 1 | Layers 0 and 1

1. Add the four-field wrist intake and route all five wrist hotspots to it. Make the wrist safety handoff silent.
2. Combine the urgent and prompt medical flags on W100. Keep urgent flags first in routing priority. After screening, direct under-18 patients to W998 and other users through the same neck check.
3. Route hand symptoms through W210 and W212, including prompt referral for persistent numbness or weakness. Continue to W220 for people without nerve symptoms. Preserve the referral for thumb catching or locking.
4. Ask W230 about a clinician diagnosis, a previously assessed sprain, load-related pain, or an unassessed injury. Use saved pain location only after the user selects load-related pain. Send thumb-side pain to W240 and route pinky-side and back/center pain to the relevant Layer 3 checks. Send locations without a suitable tendon path to medical review.
5. Reuse the six bridge IDs as silent handoffs and add a separate pinky-side bridge. Allow wrist Layer 1 to hand off to wrist Layer 3. Preserve the Layer 4 caution tracks by setting the appropriate context flags from new wrist intake.
6. Verify all hotspots, red-flag priority, under-18 routing, thumb and hand referrals, and every direct handoff. Confirm that the old layers remain valid by ID. Update the body-map and API node fixtures. Check patient copy and JSON syntax.

## Phase 2 | Layers 2 and 3

1. Retire wrist Layer 2 from the loader, handoff schema, and fixtures. Remove its FABQ dataset once active tree usage is checked. Keep shared API support for historical responses and keep wrist QuickDASH for Layer 4 compatibility.
2. Use three active thumb-side tests. Route bump tenderness or familiar pain during the little-finger push-out to the steady-thumb check. Otherwise use a bent-wrist thumb lift. Keep the indeterminate and nerve-symptom exits.
3. Combine wrist and finger movement checks with the stability questions for arthritis, tendons, and sprain. Keep the two distinct hand-tingling results and stop testing when it brings on familiar symptoms.
4. Keep minimal silent handoffs where the engine requires them. Preserve legacy Layer 4 entry nodes by ID and audit them separately. Review saved paths for changed or removed nodes, verify both clients consume the API handoffs, and refresh the fixtures.

## Phase 3 | Layer 4 and RAG

1. Retire wrist QuickDASH entries, duplicate timing questions, and redundant plan variants. Keep the six-week guided-care check and the indeterminate pain duration check. Remove the unused QuickDASH dataset after confirming neither shoulder nor elbow reads it. Keep the historical questionnaire API contract.
2. Write one stable result per condition. Keep the exact clinical labels and map the seven cataloged home plans to those labels for retrieval. Keep general guidance and referral leaves outside exercise generation.
3. Verify every safety flag and each wrist result from the shared intake through the HTTP API. Audit the graph, copy, and JSON. Test the web result controls and both clients' decision flows. Report node counts and any baseline failures in broader suites.

## Clinical references

- [Hasan et al. on six-week wrist and thumb splint outcomes](https://doi.org/10.7759/cureus.111250). The study is observational and reports outcomes over six weeks. The two-week initial splint period in the app is the requested starting plan.
- [2026 carpal tunnel guideline on nighttime neutral wrist splints](https://www.orthopt.org/uploads/content_files/files/Hand_Pain_CTS_jospt.2026.0301_new.pdf)
- [Systematic review of care for De Quervain’s tenosynovitis](https://pubmed.ncbi.nlm.nih.gov/37889490/)

- [Radial synergy test clinical study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10052622/)
- [WHAT test clinical study](https://wikimsk.org/w/img_auth.php/1/17/De_Quervain_WHAT_Test_-_Goubau_2013.pdf)

- [AAOS on wrist fracture warning signs after a fall](https://www.orthoinfo.org/bodypart/hand-wrist/scaphoid-fracture-of-the-wrist/)
- [AAOS on hand clumsiness and walking difficulty with spinal cord compression](https://www.orthoinfo.org/bodypart/neck/cervical-spondylotic-myelopathy-spinal-cord-compression/)
