"""Ingest PDF files using Neo4j's SimpleKGPipeline."""

import argparse
import asyncio
import os
from pathlib import Path

from dotenv import load_dotenv
from neo4j import GraphDatabase
from neo4j_graphrag.embeddings import OpenAIEmbeddings
from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline
from neo4j_graphrag.generation.prompts import ERExtractionTemplate
from neo4j_graphrag.indexes import create_vector_index
from neo4j_graphrag.llm.openai_llm import OpenAILLM

from .ontology import build_ontology

EXTRACTION_MODEL = "gpt-6-luna"

EXTRACTION_PROMPT = ERExtractionTemplate.DEFAULT_TEMPLATE.replace(
    "Examples:\n{examples}",
    "An ExerciseGroup is a family of exercises, such as Wand exercises. "
    "An Exercise is a specific movement, such as shoulder flexion with a wand.\n"
    "A shoulder Condition example is adhesive capsulitis. "
    "A Precaution example is avoiding movement that increases pain.\n\n"
    "Examples:\n{examples}",
)


async def ingest(paths: list[Path]) -> None:
    load_dotenv(Path(__file__).resolve().parents[2] / ".env", interpolate=False)
    database = os.environ.get("NEO4J_DATABASE", "neo4j")
    llm = OpenAILLM(model_name=EXTRACTION_MODEL)
    embedder = OpenAIEmbeddings(model="text-embedding-3-small")
    try:
        with GraphDatabase.driver(
            os.environ["NEO4J_URI"],
            auth=(os.environ["NEO4J_USERNAME"], os.environ["NEO4J_PASSWORD"]),
        ) as driver:
            pipeline = SimpleKGPipeline(
                llm=llm,
                driver=driver,
                embedder=embedder,
                schema=build_ontology(),
                prompt_template=EXTRACTION_PROMPT,
                from_file=True,
                on_error="RAISE",
                neo4j_database=database,
            )
            create_vector_index(
                driver, "ortho_chunk_embedding", "Chunk", "embedding", 1536,
                "cosine", neo4j_database=database,
            )
            for path in paths:
                print(f"Ingesting {path}", flush=True)
                await pipeline.run_async(file_path=str(path.resolve()))
                print(f"Finished {path}", flush=True)
    finally:
        await llm.aclose()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", nargs="+", type=Path, help="PDF files to ingest")
    args = parser.parse_args()
    for path in args.pdf:
        if path.suffix.lower() != ".pdf" or not path.is_file():
            parser.error(f"Not a PDF file: {path}")
    asyncio.run(ingest(args.pdf))


if __name__ == "__main__":
    main()
