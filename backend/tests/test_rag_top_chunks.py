from rag.agentic_retrieval import (
    Chunk,
    ChunkPayload,
    Search,
    SearchResult,
    ranked_context,
)


def test_ranked_context_includes_five_results_per_query() -> None:
    results = []
    for number in (1, 2):
        chunks = tuple(
            Chunk(f"{number}-{rank}", ChunkPayload(book="book", text=f"{number}-{rank}",
                  page_start=rank, page_end=rank))
            for rank in range(1, 6)
        )
        results.append(SearchResult(Search(number, "workouts", "exercise"), chunks))

    context = ranked_context(results)
    assert [chunk.text for chunk in context] == [f"{number}-{rank}" for rank in range(1, 6) for number in (1, 2)]
