CREATE TABLE public.rag_context_parents (
    id uuid PRIMARY KEY,
    build_id text NOT NULL,
    book text NOT NULL,
    source_sha256 text NOT NULL,
    heading_path jsonb NOT NULL,
    page_start integer NOT NULL CHECK (page_start > 0),
    page_end integer NOT NULL CHECK (page_end >= page_start),
    text text NOT NULL
);
ALTER TABLE public.rag_context_parents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rag_context_parents FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.rag_context_parents TO service_role;
