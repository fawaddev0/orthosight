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

Parent-child ingestion writes `parents.jsonl` and `children.jsonl` alongside the
existing extraction output. Install the `ingestion` dependency group to use the
pinned BGE tokenizer. The linked mode reads the hosted Qdrant URL and key from
`QDRANT_URL` and `QDRANT_API_KEY`, and uses `SUPABASE_URL` and
`SUPABASE_PRIVATE_KEY` to verify parent records.

After applying `supabase/migrations/20261213000000_create_rag_context_parents.sql`
to the intended Supabase project, stage a build with:

```bash
PYTHONPATH=src uv run --group ingestion python -m rag.embedding_generator /path/to/processed --version v1 --parent-child
```

The staged collection uses a content-addressed `physio_children_v1_` name.
Retry the identical command after a partial failure. Conflicting parents or
points stop the run. Parent lookup and serving integration require a subsequent
change; this command does not change a serving collection.
