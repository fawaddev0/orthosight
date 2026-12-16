# Run the RAG pipeline with Docker

Run commands from `backend/`. Set `RAG_BOOKS_DIR` to a directory containing PDF files. Set `SUPABASE_URL`, `SUPABASE_PRIVATE_KEY`, `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_WORKER_AI_TOKEN` in the shell or Compose `.env` file. Compose passes those values to the ingestion container. Qdrant runs in the Compose network.

```bash
RAG_BOOKS_DIR=/absolute/path/to/books RAG_COLLECTION=ragv2 RAG_COLLECTION_VERSION=v1 docker compose run --build --rm rag
```

The first build downloads the ingestion dependencies and the first conversion downloads local Docling models. The job preprocesses books with OCR fallback, then indexes the generated manifests. Processing output and model cache persist in Docker volumes. Use a new `RAG_COLLECTION` for a changed build of a book already present in a collection.

Run `docker compose down` to stop Qdrant. Docker volumes retain the index, model cache and processed files.
