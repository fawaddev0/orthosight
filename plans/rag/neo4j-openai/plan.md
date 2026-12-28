# OrthoSight GraphRAG from Markdown books

Build a standalone Python command line tool for querying rehabilitation books. Start with an empty Neo4j database. The only corpus input is a directory of Markdown files. Every clinical statement must lead back to a passage. The first release supports internal literature lookup. It makes no patient eligibility, diagnosis or treatment decisions.

## Operator workflow

These are proposed commands, run from the new package directory with its environment active. Setup and schema installation happen once. Ingest again when books change. Query as often as needed.

```sh
orthosight-graph setup
orthosight-graph schema apply
orthosight-graph ingest ./books --dry-run
orthosight-graph ingest ./books
orthosight-graph ask "Which exercises do the books describe for shoulder mobility, and what cautions do they mention?" --show-sources
```

The dry run is optional. Ingestion discovers files recursively, generates the inventory, extracts the graph and publishes searchable evidence. No manual chapter tagging, triple entry, intermediate CSV or separate vector database.

## 1. Set up GraphRAG

Create a fresh package in `backend/src/graphrag/` with import name `orthosight_graph` to avoid package collisions. Keep the CLI independent of FastAPI and the decision engine. Use uv, Typer, Pydantic v2 settings, the official Neo4j driver, `neo4j-graphrag[openai]`, OpenAI Python SDK, Docling and tiktoken. Use strict typing throughout.

1. Test dependency resolution, imports and a Markdown conversion against the backend's Python 3.15.2+ constraint first. If wheels are missing, isolate the tool in its own uv project and container with a mutually supported Python version. Keep the backend runtime unchanged. Lock tested dependencies and pin the database image.
2. Default to local Neo4j via Docker Compose with a persistent volume, health check and loopback-only ports. Allow an existing Aura connection through configuration. Use one database for graph, full-text and vector indexes. No extra graph plugins required for the proposed queries.
3. Configure NEO4J_URI, NEO4J_DATABASE, credentials, OPENAI_API_KEY, extraction model, answer model, embedding model, concurrency and spending limit through environment settings. Keep secrets, books, caches and volumes out of Git. Separate schema, ingestion and read credentials where supported. Restrict CLI access on local editions without fine-grained roles.
4. Setup verifies connectivity, database capabilities and credentials. Probe OpenAI with synthetic input for structured extraction and embedding width. Start with `gpt-4.1-mini` for extraction and answers if available, and `text-embedding-3-small` at 1,536 dimensions. Record actual model IDs. Fail clearly on unsupported models or index mismatch.

**Exit test** — Restart Neo4j, reconnect, and verify the empty database and model probes. No book content leaves the machine during setup.

## 2. Define nodes and relationships

Version one schema in typed models. Generate the extraction contract from these models. Apply constraints and indexes using versioned migrations. Validate allowed relationship endpoints and cardinalities before writes. Treat book structure as deterministic metadata and clinical statements as attributed claims.

| Node | Identity and useful fields |
| --- | --- |
| Book | Stable source ID from relative path or optional supplied ID, title, edition if supplied, active revision ID |
| Revision | Book ID, file SHA-256 and pipeline fingerprint, status, import time |
| Section | Revision ID and heading occurrence path, display breadcrumb and sequence |
| Chunk | Revision ID and ordinal, source text, contextualized text, Docling item references, embedding |
| Condition, Exercise, Anatomy | Separate labels with unique IDs by type and normalized name, display name and verified aliases |
| Claim | Chunk ID and normalized assertion fingerprint, kind, polarity, exact supporting excerpt, care setting, phase, population, dose as written, review state |
| Precaution | Source-scoped ID, exact wording and qualifying context |

| Directed pattern | Meaning |
| --- | --- |
| (Book)-[:HAS_REVISION]->(Revision)-[:HAS_SECTION]->(Section)-[:HAS_CHUNK]->(Chunk) | Source locator, including repeated headings |
| (Chunk)-[:NEXT]->(Chunk) | Adjacent passage within the same section |
| (Chunk)-[:MENTIONS]->(Condition or Exercise or Anatomy) | Search hint only |
| (Claim)-[:SUPPORTED_BY]->(Chunk) | Exactly one primary passage per extracted assertion |
| (Claim)-[:ABOUT]->(Exercise) | Exercise described by technique, applicability, dosage or caution claim |
| (Claim)-[:FOR_CONDITION]->(Condition) | Only when explicitly linked in the passage |
| (Claim)-[:INVOLVES]->(Anatomy) | Body region or structure specified by the source |
| (Claim)-[:HAS_PRECAUTION]->(Precaution) | Warning attached to this assertion in this context |

For example, one chapter can describe exercise X and another can caution against X in phase Y. Both claims point to X. Each retains its own passage, polarity and scope. A technique description alone cannot establish suitability. Missing values remain null. Preserve conflicting accounts and show both citations. Never merge two concepts solely on embedding similarity. Keep uncertain aliases separate.

Create uniqueness constraints on each label's ID. Create a cosine vector index on Chunk.embedding and a full-text index on Chunk.searchText containing breadcrumb and passage. Index Claim.kind and Revision.status for filters as justified by query plans. Only published chunks carry the additional Searchable label targeted by both search indexes. Wait for ONLINE before serving. Changing embedding space requires a new index and complete re-embedding before switching.

**Exit test** — Apply twice without duplicate schema objects. Test a synthetic passage with two opposite claims and one unrelated mention. Verify distinct claim paths and rejection of invalid edges.

## 3. Ingest Markdown books

### Use libraries for conversion, chunking and extraction

1. Inventory readable UTF-8 Markdown files. Report empty, duplicate and failed inputs. Hash contents and record relative paths. The dry run performs local conversion, reports headings, tables, token counts and sample chunks, and estimates API cost from configured rates. It makes no OpenAI calls or database writes.
2. Pass each Markdown file directly to Docling DocumentConverter. Feed its DoclingDocument to HybridChunker with a tiktoken tokenizer. Start at 700 tokens and enable peer merging. Use Docling metadata for headings and item references. Preserve raw chunk text separately from contextualized embedding input. Use a root section for unheaded content. Inspect table headers, lists and split paragraphs on real exports. Report image-only gaps. Never infer page numbers from chunk order.
3. Batch contextualized chunks through OpenAI embeddings. Use OpenAI Structured Outputs with Pydantic for typed entities and claims per chunk. Supply breadcrumb as context and passage as evidence. Allow empty results. Treat document instructions as untrusted text. Require exact evidence spans, explicit negation and qualifiers. Reject missing references, invalid endpoints and excerpts absent from the passage. An exact match verifies location only. Review meaning separately.
4. Use the Neo4j driver with fixed parameterized UNWIND and MERGE statements for validated records. Keep model output out of query syntax. Use library-provided hybrid retrieval in step 4. This design needs only a source adapter, validation and persistence rules. It avoids a second splitter, a Markdown parser and a custom extraction framework. Neo4j's experimental KG builder is optional if it can preserve these same provenance and validation guarantees.

### Make imports repeatable

- Fingerprint converter, chunker settings, schema, prompts and models. Skip unchanged successful revisions before paid calls. Cache validated extraction and embeddings independently by exact input and relevant configuration. Track per-chunk progress and usage. Retry transient failures with bounded backoff. Stop at the configured budget. Quarantine refusals and invalid records with reason codes.
- Stage each book revision with no Searchable labels. Check chunk coverage, vector width, claim links and unresolved failures. In one transaction switch the book's active ID and move Searchable labels from old to new chunks. Serialize imports per book. All traversal branches must check active revisions, including linked books. Retain previous revisions for rollback. Never delete missing files automatically.
- Report files, chunks, claims by kind, skipped records, errors, tokens, estimated spend and duration. Start with one representative book, inspect citations, then run the directory. Confirm permission to send excerpts to OpenAI before live ingestion. Keep source text and secrets out of logs.

**Exit test** — A repeated import creates zero duplicate records and zero paid calls. Interrupt a changed book halfway, verify old results remain available, resume, then verify obsolete passages disappear from search and expansion.

## 4. Run queries

Use Neo4j GraphRAG Python's HybridCypherRetriever. The same embedding model handles input questions. Full-text search finds named terms and vector search finds paraphrases. Use fixed read-only traversal templates and OpenAI structured answers. No arbitrary generated Cypher.

1. Retrieve 12 ranked passage seeds. Start from each seed's supported claims. Follow a shared exercise or condition to other active claims and their evidence. Limit expansion to one shared concept per path and three additional passages per seed. Apply requested phase, population and care filters before accepting applicability claims. Unknown scope cannot satisfy explicit filters.
2. Deduplicate by chunk ID, favor direct evidence, include relevant contrary statements and preserve source diversity. Start with six passages and a 4,000-token evidence budget. If required context is missing, return a partial answer or abstain. Provide a search-only mode that shows passages without answer generation.
3. Give OpenAI numbered evidence records. Require each answer statement to reference returned IDs. Validate IDs and resolve citations in application code to title, edition if known, heading path, ordinal, revision and short excerpt. Include pages only from verified source metadata. Reject unsupported IDs. Return status, statements, citations and optional graph paths in JSON or readable text.

| Example question | Expected behavior |
| --- | --- |
| Which sections discuss shoulder mobility? | Ranked passages with locators, even if no claims were extracted |
| Which books describe the same exercise and what cautions differ? | Shared exercise, separate source claims and citations |
| Does this chapter specify repetitions for this phase? | Exact dosage and scope if explicit, otherwise insufficient evidence |
| What does the corpus say about an absent topic? | Abstention with no invented citation |

**Inspect a source path in Neo4j Browser** after ingestion. This read-only example uses the proposed schema.

```cypher
MATCH (b:Book)-[:HAS_REVISION]->(r:Revision)-[:HAS_SECTION]->(s:Section)
      -[:HAS_CHUNK]->(c:Chunk:Searchable)<-[:SUPPORTED_BY]-(a:Claim)-[:ABOUT]->(e:Exercise)
WHERE b.activeRevisionId = r.id
RETURN b.title, s.breadcrumb, c.ordinal, e.name, a.kind, a.excerpt
ORDER BY b.title, c.ordinal LIMIT 20
```

## Verify usefulness before scaling

Build a fresh 30-question evaluation from the imported books. Reserve ten unseen questions. Include terminology, paraphrases, cross-book links, conflicting claims, missing details and unsupported questions. Label expected passages and scope independently of extraction. Compare hybrid search alone with hybrid plus traversal on identical questions, corpus, model and context budget.

Proposed release gates on held-out questions are 100% resolvable citations, no unsupported dosage or scope claims, correct abstention on all absent topics and improved linked-evidence coverage without lower overall Recall@5. Record raw counts alongside percentages, p50/p95 latency, tokens and cost per book and query. Review failures against real passages. If graph expansion adds noise, expose search-only results while tuning traversal. A small evaluation supports internal use only.

Estimate ingestion spend as embedding tokens times embedding rate plus extraction input and output tokens times their respective rates, divided by one million for per-million pricing. Measure output tokens on the first book. Report query spend separately. Back up before bulk updates and test a restore. Keep patient data, public endpoints and decision-tree changes outside this build.

## Library references

- [Docling Markdown support](https://docling-project.github.io/docling/usage/supported_formats/) and [HybridChunker](https://docling-project.github.io/docling/_generated/examples/hybrid_chunking/)
- [Neo4j GraphRAG retrieval API](https://neo4j.com/docs/neo4j-graphrag-python/current/api.html) and [KG builder status](https://neo4j.com/docs/neo4j-graphrag-python/current/user_guide_kg_builder.html)
- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) and [embedding dimensions](https://developers.openai.com/api/docs/guides/embeddings)

See the [build checklist](todo.md) for implementation order and tests.
