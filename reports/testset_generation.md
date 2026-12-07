# Candidate testset generation

The raw file contains 50 Codex-authored candidate rows: 25 single-hop, 15 multi-hop, and 10 unanswerable candidates. The reference IDs span 40 distinct Qdrant chunks, seven condition labels, and all four clinical layers. The full sampled IDs, assigned condition/layer, and text SHA-256 hashes are in `scripts/testset_candidates.json`. Conditions and layers are curator assignments; the corpus does not contain equivalent clinical-layer metadata. Some chunks cover more than one condition or layer, and the manifest records the first assigned use.

A read-only scroll of `physio_v3` returned 8,242 unique records, of which 616 were labeled shoulder. Sampled records include book passages, not independently validated clinical guidelines. Questions preserve source qualifiers where identified. For example, general glenohumeral arthritis should not be interpreted as osteoarthritis-specific evidence, and postoperative SLAP precautions are not diagnostic test results. Some multi-hop questions combine related findings rather than requiring a clinical diagnosis. Independent semantic and clinical review is required before this dataset is a benchmark.

The ten unanswerable candidates ask for numerical diagnostic accuracy. A corpus-wide text search found 54 chunks containing sensitivity, specificity, or likelihood-ratio language; the shoulder-related matches identified were unrelated uses such as specificity of training. Search evidence is not proof of absence: OCR errors, other vocabulary, tables, and evidence split between chunks could hide relevant information. Do not treat the ten labels as verified without independent review. Reference IDs and texts are intentionally empty for those candidates.

Codex authored the candidate questions; no external LLM was used to generate them. A temperature of 0.2 was not configured or measured for Codex generation. The script materializes the saved candidate definitions and retrieves their source text; it does not generate questions or prove semantic support or absence. It checks the hash of every sampled text before writing. The local snapshot used for this run is temporary and not a durable artifact; without `--snapshot`, the script scrolls the configured Qdrant collection read-only.

Reproduction with the backend environment active:

```bash
python scripts/generate_testset.py
```

The script fails if a sampled chunk is missing or changed. The current corpus can change, so a fresh run does not establish that the absence review remains valid.
