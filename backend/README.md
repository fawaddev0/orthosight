# OrthoSight backend

Exercise-plan retrieval searches the `ragv4` Qdrant collection only. Older
`RAG_COLLECTIONS` settings do not change the serving collection.

This project uses Python 3.15.2 and [uv](https://docs.astral.sh/uv/getting-started/installation/). Install the ingestion group to preprocess local PDF books with Docling:

```bash
uv sync --group ingestion
uv run --group ingestion python src/rag/book_preprocessor.py ../sources/rag/shoulder-2.pdf -o /tmp/orthosight-ragv2
PYTHONPATH=src uv run --group ingestion python -m rag.embedding_generator /tmp/orthosight-ragv2 --collection ragv2 --version v2
```

Docling downloads local layout, table and OCR models on first use. Native PDF text is parsed with OCR for affected regions and pages. If a detectable defect remains, recovery retries only its source page and requires a unique position and readable-context match. A book with unresolved defects fails before manifests are published. Source PDFs are never modified.

Each output directory contains `parents.jsonl`, `children.jsonl`, `clean.md`, and `report.json`. Children retain Docling's source page ranges, including ranges spanning multiple pages. The indexer validates source references, page ranges, parent-child spans and embedding limits before connecting to external services. It uses `QDRANT_URL`, `QDRANT_API_KEY`, `SUPABASE_URL`, `SUPABASE_PRIVATE_KEY`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_WORKER_AI_TOKEN`. Apply the parent-store migration before indexing.

A changed build of an already indexed book cannot be mixed into the same collection. Choose a new collection when reindexing a book after changing the parser or source. Preprocessing itself makes no hosted indexing calls.

Final plan generation uses retrieved Supabase parents with parent IDs and source pages. For phase-filtered passages containing phase markers, it exposes only validated child spans associated with permitted phases. Parents are deduplicated across searches. Surgical headings and surgical opening
paragraphs remain excluded; a later discussion of surgery does not discard an
otherwise conservative treatment section. The model is instructed to exclude
postoperative protocols from home plans. Context budgeting admits whole parents
without truncating their text.

`rag_parents_hydrated` records retained parent IDs and byte counts;
`rag_final_context` records the parent IDs and text bytes selected for the final
LLM call. These events do not log patient answers or full textbook passages.
Run `uv run pytest tests/test_parent_context_generation.py tests/test_rag.py -q`
to verify full-parent delivery, deduplication, source metadata, and surgical exclusions.


Protocol handling retains full parent passages and assigns phase labels to child spans. For
`controlled_motion`, search prefers Phases II–IVa and excludes IVb–VI from final
context. Retrieval has a 21-second budget; final generation starts a separate
40-second budget after context selection.

Evidence validation normalizes case, bullets, punctuation, and whitespace.
It first checks normalized substring containment, then requires at least 85%
multiset word overlap against the cited parent. Invalid citations remove only
the affected item; a ready plan still requires valid exercises and precautions.
Literal `None` and `N/A` instruction strings become empty strings. The generation
prompt prioritizes supported bodyweight exercises for no-equipment preferences.


Cloudflare documents a 256,000-token context window for Gemma 4 26B A4B.
The agentic path counts prompt text using Google’s Gemma 4 26B A4B IT tokenizer,
reserving 3,072 tokens for completion and 1,024 for message and schema framing.
The tokenizer is pinned by SHA-256: cc8d3a0ce36466ccc1278bf987df5f71db1719b9ca6b4118264f45cb627bfe0f.
Cloudflare may use different message framing or tokenizer revisions. Whole parents
that do not fit the remaining budget are skipped.
Lateral and medial elbow tendinopathy bypass condition-family and protocol-phase
filters, while source, surgical, ranking, and evidence checks still apply.
