# Fresh GraphRAG build checklist

Follow the [design](plan.md) in order. Paths below are proposed relative to the GraphRAG package. Each task depends on the preceding task unless stated otherwise. Keep fixtures synthetic until the approved book run.

## 1. Setup

- [ ] **1. Resolve dependencies** (M, pyproject.toml, uv.lock, tests/test_runtime.py). Verify Python compatibility with a clean install, selected model clients and one Docling Markdown conversion. Record the tested runtime.
- [ ] **2. Provision Neo4j** (M, compose.yaml, .env.example, settings.py, tests/test_settings.py). Start from an empty volume. Verify health, persistence after restart and safe failures on missing credentials.
- [ ] **3. Expose setup** (S, cli.py, tests/test_setup.py). Run synthetic model probes and database checks. Test wrong embedding width and unavailable model errors.

**Checkpoint** — A clean environment passes setup without accessing a book.

## 2. Schema

- [ ] **4. Define typed records** (M, schema.py, validation.py, tests/test_schema.py). Cover missing scope, negation, conflicting assertions and invalid endpoints with synthetic examples.
- [ ] **5. Install constraints and indexes** (M, migrations/, cli.py, tests/test_migrations.py). Apply twice. Inspect SHOW INDEXES and SHOW CONSTRAINTS. Verify duplicate IDs fail and staged chunks stay invisible.

**Checkpoint** — Inspect one source path and two distinct claims for the same exercise in a disposable database.

## 3. Markdown ingestion

- [ ] **6. Preview books locally** (M, documents.py, cli.py, tests/test_documents.py, fixtures/). Run dry-run against headings, repeated titles, lists, tables and unheaded text. Assert stable locators and zero paid calls. Can start after task 1.
- [ ] **7. Extract claims** (M, extraction.py, prompts/, tests/test_extraction.py). Use SDK structured parsing. Test unsupported quotes, empty output, refusals and document instructions. Requires tasks 4 and 6.
- [ ] **8. Embed and checkpoint** (M, embeddings.py, cache.py, tests/test_cache.py). Mock rate limits, budget exhaustion and model changes. Check independent cache reuse and vector dimensions.
- [ ] **9. Publish one book** (M, writer.py, ingest.py, cli.py, tests/test_ingest.py). Verify counts and locators against the source. Run twice and assert zero additional API calls or records.
- [ ] **10. Recover and update** (M, revisions.py, ingest.py, tests/test_revisions.py). Interrupt an update, resume it and roll back. Check active results, shared entities and isolation across two books.

**Checkpoint** — Review a real book's headings, table-derived claims, missing metadata and measured cost. Import the remaining authorized Markdown files within budget.

## 4. Queries and evaluation

- [ ] **11. Retrieve evidence** (M, retrieval.py, queries/, tests/test_retrieval.py). Compare hybrid seeds with bounded traversal. Check cross-book links, scope filters, stale revisions and unrelated mentions.
- [ ] **12. Generate cited answers** (M, answers.py, cli.py, tests/test_answers.py). Verify JSON and text output, source-only mode, conflicting sources, invalid citation rejection and abstention.
- [ ] **13. Evaluate and document** (M, evaluation.py, cases.json, report.md, README.md). Prepare fresh labels after task 10, freeze held-out questions before tuning and report both retrieval modes against the design gates. Rehearse backup and restore.

**Final checkpoint** — Run scoped pytest, strict mypy and Ruff on the new package. Repeat setup, schema apply, ingest and ask from a clean database. Record versions, observed cost, latency, coverage and unresolved failures. Keep results internal until reviewed.
