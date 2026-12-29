"""Preserve PDF page boundaries for Neo4j's knowledge graph pipeline."""

from collections.abc import Iterator
from pathlib import Path

from neo4j_graphrag.components.data_loader import PdfLoader
from neo4j_graphrag.components.text_splitters.base import TextSplitter
from neo4j_graphrag.components.types import TextChunk
from pypdf import PdfReader


class PagePdfLoader(PdfLoader):
    """Extract PDF text with the same parser as Neo4j's default loader."""

    @staticmethod
    def load_file(file: str, fs: object) -> str:
        with Path(file).open("rb") as source:
            pdf = PdfReader(source)
            pages = [page.extract_text().replace("\f", " ") for page in pdf.pages]
        if not pages:
            raise ValueError(f"PDF has no pages: {file}")
        empty = [str(index) for index, page in enumerate(pages, 1) if not page.strip()]
        if empty:
            raise ValueError(f"PDF pages have no extractable text: {', '.join(empty)}")
        return "\f".join(pages)


class PageSplitter(TextSplitter):
    """Create one chunk per PDF page, with a 1-based page number."""

    def iter_chunks(self, text: str) -> Iterator[TextChunk]:
        for index, page in enumerate(text.split("\f")):
            yield TextChunk(text=page, index=index, metadata={"page": index + 1})
