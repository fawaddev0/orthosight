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

## Ask a question

Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_WORKER_AI_TOKEN`, along with
`OPENAI_API_KEY` and the Neo4j connection variables above. The command queries
the existing `ortho_chunk_embedding` index using OpenAI `text-embedding-3-small`,
the same embedding model used during ingestion. It does not change ingestion.

From `backend`:

```bash
uv run --locked --group graphrag python -m graphrag.ask "What exercises help with shoulder mobility?"
```

The question is sent to OpenAI to create its search vector. Retrieval includes
matching passages and their linked conditions, exercise groups, exercise variants,
and precautions. Retrieved text and the question are then sent to Cloudflare
Gemma 4. The model returns JSON containing up to five exercise names and a list
of precautions. The web endpoint also supplies an empty `instructions` array to
maintain the existing web response format.

The backend `/api/exercise-plan` endpoint uses the same retriever and answer
model. Start the backend with the `graphrag` dependency group installed and the
same environment variables configured. The diagnosis is sent to OpenAI for
retrieval; the patient history, questionnaire and retrieved passages are sent
to Cloudflare for answer generation. The existing web button calls this endpoint.
