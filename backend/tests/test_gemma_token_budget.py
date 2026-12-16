import json

from rag import agentic_retrieval as retrieval
from rag import response_generator as generation


def test_gemma_tokenizer_uses_model_vocabulary() -> None:
    assert generation.gemma_token_count('Hello world') == 2
    assert generation.gemma_token_count('Hello world') != len(b'Hello world')


def test_selection_uses_token_counts_and_whole_parents() -> None:
    chunks = [retrieval.ContextChunk(book='book', heading_path=[], text='Hello world ' * 100,
                                    matches=[], section_id=str(i)) for i in range(3)]
    prefix = '{"chunks":'
    one = prefix + retrieval.context_json(chunks[:1], 100000) + '}'
    budget = generation.gemma_token_count('system' + one) + 10
    selected = generation.select_gemma_context(chunks, 'system', prefix, budget)
    assert len(json.loads(selected)) == 1
    assert json.loads(selected)[0]['text'] == chunks[0].text
