# PDF GraphRAG

Install the GraphRAG dependency group from `backend`:

```bash
uv sync --locked --group graphrag --inexact
```

Set `OPENAI_API_KEY`, `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, and optionally `NEO4J_DATABASE` in `backend/.env`. Ingest selected PDFs from `backend`:

```bash
uv run --locked --group graphrag graphrag ../sources/rag/shoulder-1.pdf
uv run --locked --group graphrag graphrag ../sources/rag/*.pdf
```

The command sends PDF page text to OpenAI and writes to the configured Neo4j database. It uses Neo4j's `SimpleKGPipeline`, the ontology in `ontology.py`, and a page-aware PDF loader and splitter. Each `Chunk` stores text, its 1-based `page`, and an OpenAI embedding. Neo4j's lexical graph links chunks to their document and extracted entities. The command creates a cosine vector index on `Chunk.embedding`.

The PDF parser requires extractable text on every page. It reports empty pages rather than silently skipping them. It does not perform OCR. Default entity resolution merges nodes with matching labels and names, so alternate names and links across distant pages may need review. The default pipeline writes as it processes each file. A failed or repeated run may leave partial data or duplicates.
