# OrthoSight backend

This project uses Python 3.15.2 and [uv](https://docs.astral.sh/uv/getting-started/installation/). Run these commands from `backend/`:

```bash
uv sync --group dev
uv run pytest tests/test_book_preprocessing.py -v
uv run python src/rag/book_preprocessor.py src/rag/test_books -o /tmp/orthosight-processed --no-ocr
```

`uv.lock` records resolved package versions. The local `.venv` is ignored by Git.

The PDF preprocessing tests use four digital shoulder-book excerpts in `src/rag/test_books`. OCR on scanned PDFs requires Tesseract and language data, which this project does not install. Processing reports record quality flags for troubleshooting. Indexing includes every generated chunk that passes structural validation.

Strict mypy and Ruff checks for `src/rag` currently report existing issues. Run them with:

```bash
uv run mypy --strict src/rag
uv run ruff check src/rag
```

Parent-child ingestion is the only indexing path. PDF extraction retains figure
and table captions by default and exports `parents.jsonl` and `children.jsonl`
alongside diagnostic Markdown and layout reports. Install the `ingestion`
dependency group for the pinned BGE tokenizer.

```bash
uv run --group ingestion python src/rag/book_preprocessor.py ../sources/rag/shoulder-2.pdf -o /tmp/orthosight-ragv2 --no-ocr
PYTHONPATH=src uv run --group ingestion python -m rag.embedding_generator /tmp/orthosight-ragv2 --collection ragv2 --version v2
```

The indexer uses `QDRANT_URL`, `QDRANT_API_KEY`, `SUPABASE_URL`, and
`SUPABASE_PRIVATE_KEY`. Apply the parent-store migration before ingestion.
Parents are verified in Supabase before child vectors are written to Qdrant.
Every child requires nonblank source IDs, valid pages, a matching parent, and an
embedding input of at most 512 tokens. Stored payloads and counts are verified.

Named collections preserve other books and support retrying the same build.
A different build of an already indexed book fails rather than silently mixing
revisions. The retired section-only indexer and `--parent-child` switch are removed.
Retrieval defaults to `ragv2`; agentic retrieval also discovers distinct alias
targets. `RAG_COLLECTIONS` can explicitly override those targets. Restart running
backend processes after changing the serving default.

`clean.md` is a review export, not an ingestion input. Markdown ingestion needs
an explicit source-block and page mapping to preserve provenance.

Final plan generation uses the full text of retrieved Supabase parents, with
parent IDs and source pages, rather than the matched child excerpts. Parents
are deduplicated across searches. Surgical headings and surgical opening
paragraphs remain excluded; a later discussion of surgery does not discard an
otherwise conservative treatment section. The model is instructed to exclude
postoperative protocols from home plans. Context budgeting admits whole parents
without truncating their text.

`rag_parents_hydrated` records retained parent IDs and byte counts;
`rag_final_context` records the parent IDs and text bytes selected for the final
LLM call. These events do not log patient answers or full textbook passages.
Run `uv run pytest tests/test_parent_context_generation.py tests/test_rag.py -q`
to verify full-parent delivery, deduplication, source metadata, and surgical exclusions.


ragv2 protocol handling splits parent passages at Phase I–VI labels, preserving
source blocks and page ranges across continued protocol titles. For
`controlled_motion`, search prefers Phases II–IVa and excludes IVb–VI from final
context. Retrieval has a 21-second budget; final generation starts a separate
40-second budget after context selection.

Evidence validation normalizes case, bullets, punctuation, and whitespace.
It first checks normalized substring containment, then requires at least 85%
multiset word overlap against the cited parent. Invalid citations remove only
the affected item; a ready plan still requires valid exercises and precautions.
Literal `None` and `N/A` instruction strings become empty strings. The generation
prompt prioritizes supported bodyweight exercises for no-equipment preferences.

The `shoulder-2` profile repairs private-use ligatures by embedded font subset.
Extraction automatically loads these glyph mappings for that filename. Ingestion
rejects parent manifests containing unresolved U+E000–U+E0FF characters.
Run `uv run pytest tests/test_rag_v2_fixes.py -q` for these regressions.


Cloudflare documents a 256,000-token context window for Gemma 4 26B A4B.
The agentic path counts prompt text using Google’s Gemma 4 26B A4B IT tokenizer,
reserving 3,072 tokens for completion and 1,024 for message and schema framing.
The tokenizer is pinned by SHA-256: cc8d3a0ce36466ccc1278bf987df5f71db1719b9ca6b4118264f45cb627bfe0f.
Cloudflare may use different message framing or tokenizer revisions. Whole parents
that do not fit the remaining budget are skipped.
Lateral and medial elbow tendinopathy bypass condition-family and protocol-phase
filters, while source, surgical, ranking, and evidence checks still apply.
