"""Verify child retrieval supplies full parent passages to final generation."""
import json

import pytest

from decision_tree.models import DiagnosisNode
from rag import agentic_retrieval as retrieval
from rag import cloudflare_ai, response_generator
from rag.parent_store import ParentRow


@pytest.mark.parametrize('condition', [
    'Frozen shoulder', 'Anterior shoulder instability', 'Posterior shoulder instability',
    'Acromioclavicular joint osteoarthritis', 'Glenohumeral osteoarthritis',
])
def test_full_parent_text_reaches_final_llm(monkeypatch: pytest.MonkeyPatch, condition: str) -> None:
    text = (f'{condition}. Pendulum exercise. Move the arm gently.\n\n'
            'Avoid painful movement.\n\n'
            'Arthroscopic surgery is discussed separately for refractory cases.\n\n'
            'PARENT END MARKER: Review symptoms before progressing.')
    parent = ParentRow(id='parent', build_id='build', book='shoulder-2', source_sha256='hash',
        heading_path=[condition, 'Conservative treatment'], page_start=10, page_end=12, text=text)
    child = retrieval.Chunk('child', retrieval.ChunkPayload(book='shoulder-2', heading_path=parent.heading_path,
        text='Pendulum exercise.', page_start=11, page_end=11, parent_id='parent', build_id='build'))
    searches = [retrieval.Search(index + 1, intent, 'exercises') for index, intent in enumerate(retrieval.INTENTS)]
    monkeypatch.setattr(retrieval, '_collections', lambda: ('ragv2',))
    monkeypatch.setattr(retrieval, '_initial', lambda clinical, deadline: searches)
    monkeypatch.setattr(retrieval, '_search', lambda condition, search, collections, deadline:
                        retrieval.SearchResult(search, (child,)))
    monkeypatch.setattr(retrieval, '_next_search', lambda *args: None)

    def fetch(self: object, parent_ids: list[str]) -> list[ParentRow]:
        assert parent_ids == ['parent']
        return [parent]

    monkeypatch.setattr(retrieval.SupabaseParentStore, 'fetch', fetch)
    calls: list[dict[str, object]] = []

    def generate(system: str, user: str, schema: dict[str, object], **kwargs: object) -> str:
        payload = json.loads(user)
        assert payload['chunks'][0]['text'] == parent.text
        assert payload['chunks'][0]['section_id'] == parent.id
        assert payload['chunks'][0]['page_start'] == 10
        assert len(payload['chunks']) == 1
        assert len(payload['chunks'][0]['matches']) == 3
        calls.append(payload)
        return json.dumps({'exercises': [{'name': 'Pendulum exercise', 'sets': None, 'reps': None,
            'instructions': 'Move the arm gently.', 'source_section_id': 'parent',
            'evidence_quote': 'Pendulum exercise. Move the arm gently.'}],
            'precautions': [{'text': 'Avoid painful movement.', 'source_section_id': 'parent',
                             'evidence_quote': 'Avoid painful movement.'}]})

    monkeypatch.setattr(cloudflare_ai, 'generate_json', generate)
    request = response_generator.AnswerRequest(
        diagnosis=DiagnosisNode(id='test', type='diagnosis', title=condition, primaryDiagnosis=condition,
            differentials=(), confidenceScore=90), patient_history='Synthetic test case.',
        questionnaire=[response_generator.QuestionnaireResponse(question_id='q', question='Limitation?', answer='Reaching.')])
    plan = response_generator.generate_plan(request)
    assert calls
    assert plan.status == 'ready'
    assert plan.exercises[0].source_section_id == parent.id


def test_explicit_postoperative_parent_is_still_excluded() -> None:
    for headings, text in [(['Postoperative Management'], 'Exercise after healing.'),
                           (['Treatment'], 'After surgical repair use a sling.')]:
        parent = ParentRow(id='parent', build_id='build', book='shoulder-2', source_sha256='hash',
            heading_path=headings, page_start=1, page_end=1, text=text)
        assert retrieval.hydrate_parents([('parent', 'build')], [parent]) == []
