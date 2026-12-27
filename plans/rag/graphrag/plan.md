# GraphRAG pilot

## Goal

Test whether following explicit relationships improves evidence retrieval for adhesive capsulitis. Start with an offline internal evidence lookup using synthetic cases. Use both existing diagnosis tracks and one nonoperative protocol phase selected explicitly in each relevant case.

## Design

- Use the [rehabilitation catalog and pilot](../rehab-dataset/plan.md) as seed data. The records are drafts. The catalog maps diagnosis tracks to condition groups. The pilot links exercise candidates, precautions and source locations.
- Use the existing Docling parent and child manifests for traceable passages. If those manifests already exist for the pilot sources, reuse them. Resolve each evidence locator to a verified passage and retain source hash, build ID, parent ID, heading and page range.
- Build a typed, in-memory graph from the pilot records. Use a scoped exercise candidate to connect a condition and protocol phase to a technique. Attach evidence, precautions and review status to the specific claim. Keep technique evidence and protocol applicability separate. Record unresolved links as evidence gaps.
- Use the existing Qdrant and Supabase retrieval path as the baseline. Compare it with the same retrieval path plus bounded graph expansion. Keep the corpus, input and context budget fixed. Use the same generator for both arms if evaluating generated text.
- Keep eligibility and referral decisions in the existing decision workflow. Graph expansion retrieves evidence for review. Phase, care setting and approval status remain explicit. Unknown phase or scope produces an unresolved result. Patient-facing checks reject draft records.

## Decision after the pilot

Measure whether graph expansion finds linked evidence that the baseline misses. Compare parent Recall@5, required evidence coverage, out-of-scope hits, latency and abstention on unsupported cases. Require traceable citations and zero scope or referral violations on the reviewed pilot cases. Repeat on held-out cases before considering serving integration. Choose a persistent graph store only if the experiment shows value and the operating requirements call for one.

If the goal includes learning the Microsoft GraphRAG package, run its public tutorial in a separate environment and try Local Search first. The OrthoSight pilot uses a curated graph so each relationship can be reviewed against its evidence. [Microsoft GraphRAG getting started](https://microsoft.github.io/graphrag/get_started/)

See the [ordered implementation checklist](todo.md).
