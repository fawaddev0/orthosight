# Elbow decision-tree simplification

## Initial repository findings

- The Python engine loads all 13 layer files read-only and validates node IDs, same-layer edges, and cross-layer handoffs. A router edge from Layer 0 directly to E100 fails validation. Layer 1 to Layer 3 also needs an explicitly permitted handoff. The API already skips named shoulder bridges in its evaluator. Web follows remaining diagnosis handoffs automatically, while mobile displays them.
- Both clients render API-defined profile fields and screening. The shared body map uses a figure variant and side for navigation. Neither value needs to enter the dedicated elbow profile.
- RAG derives the retrieval label from `clinicalName` via `_retrieval_condition`. There is no separate diagnosis condition-key field. The retrieval and client plan eligibility rules do not currently support the three new elbow outcomes.
- Core and audit tests enforce graph integrity, safety priority, questionnaire behavior, and test-result thresholds. The body-map contract expects the old elbow profile and assumes all profiles collect side. Shoulder regression tests also pin the old elbow path. Client controller, parity, and snapshot tests cover navigation, handoffs, and saved-path replay.

## Phase 1 | Intake and triage

1. Route all five elbow hotspots to `0200_elbow`. Collect age, onset, duration, and elbow-specific history. Preserve the acute-overload and load-risk context that Layer 4 still consumes. Keep `0810` as a minimal, silent Layer 0 handoff.
2. Merge the safety checks into `E100`. Preserve urgent priority over routine referrals and move the acute posterior injury cues from `E500` into `E100`. Route patients under 18 to `E998` after urgent screening. Run neck, nerve, and movement triage in sequence when previous checks are clear, regardless of pain location.
3. Route all five stored locations explicitly. Use `E235` for missing context and a general in-person assessment for unrecognized values. Put finger symptoms through the targeted nerve check, front symptoms through the front-elbow referral, and back symptoms through `E504`.
4. Give cubital tunnel, olecranon bursitis, and distal triceps tendinopathy terminal diagnoses with canonical clinical names and condition-specific next steps. Add one cubital-tunnel severity question after the position check. Send constant numbness, muscle loss, and dropping objects to specialist assessment.
5. Keep `E400` and `E410` as minimal, silent handoffs directly to `E3000` and `E3500`. Add the required Layer 1 to Layer 3 permission in the loader. Keep Layer 2 loadable by ID during this phase. Update graph tests to verify legacy Layer 2 from its own entries and assert that fresh intake bypasses it.
6. Update the shared intake fixture and routing tests. Verify all five hotspots, mixed red flags, age triage, missing location, both cubital-tunnel levels, back-elbow options, and outer and inner handoffs. Keep diagnosis titles and self-care instructions in plain language.

## Phase 2 | Elbow Layers 2 and 3

1. Retire elbow Layer 2 from the file registry and handoff schema, remove its FABQ-specific context writer, and delete its dataset after updating references. Keep shared FABQ for wrist. Web and mobile follow the backend API graph. Refresh their assessment fixtures and verify the Layer 1 to Layer 3 transition.
2. Keep one node per self-test. Follow the requested outer routing, where the stretch-positive route contains three pain checks and one wrist strength check. Use the direct inner branch: pain or tenderness goes to E3710, no pain goes to E3650, and ring or little finger symptoms go to an in-person check.
3. Merge the duplicate tendon outcomes and route to E4110, E4410, or E4310 in Layer 4. Keep the old Layer 4 QuickDASH nodes addressable by ID until Phase 3 reviews them. Verify their isolation from new assessments, all Layer 3 edges, and wrist FABQ routing.
4. Use the existing saved-path replay check. Saved assessments containing retired elbow nodes or changed answers can require a restart. Preserve selected movement illustrations, including the equipment-free inner wrist curl.

## Phase 3 | Elbow Layer 4 and RAG

1. Delete the three elbow QuickDASH entries and the four duplicate plan or pacing nodes. Keep wrist QuickDASH and its scoring. Use twelve weeks of consistent guided exercise without improvement for referral at E4110 and E4410. Keep E4310 as the duration check for elbow pain without a clear test pattern.
2. Keep concise written results for every outcome. Use the canonical lateral and medial tendon retrieval labels from the catalog. Only E4810 and E4820 have elbow exercise mappings. The other terminal outcomes remain valid diagnosis payloads with written next steps. Verify that these outcomes do not start retrieval at the phased plan endpoint.
3. Run the graph audit, exhaustive screening checks, and full intake-to-result HTTP paths for all five conditions and both referral tiers. Verify client decision-tree tests and exercise-plan requests with deterministic retrieval and generation inputs. Report broader baseline failures separately.

## Clinical references

- [BESS 2023 tennis elbow care pathway](https://bess.ac.uk/wp-content/uploads/2023/11/singh-et-al-2023-bess-patient-care-pathway-tennis-elbow.pdf)

- [AAOS on outer elbow pain during resisted wrist motion](https://orthoinfo.aaos.org/en/diseases--conditions/tennis-elbow-lateral-epicondylitis/)
- [AAOS on elbow nerve pressure, weakness, and muscle loss](https://www.orthoinfo.org/bodypart/elbow/ulnar-nerve-entrapment-at-the-elbow/)
- [AAOS on elbow tip swelling and infection after a break in the skin](https://www.orthoinfo.org/bodypart/elbow/elbow-olecranon-bursitis/)
