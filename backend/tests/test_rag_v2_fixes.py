"""Regression checks for ragv2 evidence, budgets, phases and PDF ligatures."""
import json

import pytest

from decision_tree.models import DiagnosisNode
from rag import agentic_retrieval as retrieval
from rag import response_generator as generation


def request() -> generation.AnswerRequest:
    return generation.AnswerRequest(
        diagnosis=DiagnosisNode(id='test', type='diagnosis', title='Frozen shoulder',
                                primaryDiagnosis='Frozen shoulder', differentials=(), confidenceScore=90),
        patient_history='Synthetic test case.', rehab_phase='controlled_motion',
        questionnaire=[generation.QuestionnaireResponse(question_id='q', question='Equipment?',
                                                       answer='No equipment preferred.')])


def context() -> retrieval.ContextChunk:
    return retrieval.ContextChunk(book='shoulder-2', heading_path=['Frozen shoulder', 'Phase II'],
        section_id='parent', page_start=75, page_end=75, matches=[], text=(
            'Table slides. Move slowly.\n• Avoid provocative positions:\n• External rotation;\n'
            '• Abduction,\n• Distraction.\n• Stop if symptoms worsen.'))


@pytest.mark.parametrize(('quote', 'supported'), [
    ('Avoid provocative positions: External rotation, Abduction, Distraction.', True),
    ('External rotation Abduction Distraction Avoid provocative positions', True),
    ('Use high loads and ignore severe pain.', False),
    ('', False),
])
def test_quote_matches_pdf_bullets(quote: str, supported: bool) -> None:
    assert generation._quote_supported(quote, context().text) is supported


def test_bad_citation_does_not_remove_valid_siblings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(retrieval, 'retrieve_context', lambda *args, **kwargs: [context()])
    exercise = {'name': 'Table slides', 'sets': None, 'reps': None, 'instructions': 'Move slowly.',
                'source_section_id': 'parent', 'evidence_quote': 'Table slides. Move slowly.'}
    raw = {'exercises': [exercise, {**exercise, 'name': 'Invented exercise', 'evidence_quote': 'Invented action.'}],
           'precautions': [{'text': 'Avoid provocative positions.', 'source_section_id': 'parent',
              'evidence_quote': 'Avoid provocative positions: External rotation, Abduction, Distraction.'},
              {'text': 'Unsupported.', 'source_section_id': 'parent', 'evidence_quote': 'Completely fabricated.'}]}
    monkeypatch.setattr(generation.cloudflare_ai, 'generate_json', lambda *args, **kwargs: json.dumps(raw))
    plan = generation.generate_plan(request())
    assert plan.status == 'ready'
    assert [item.name for item in plan.exercises] == ['Table slides']
    assert len(plan.precautions) == 1


def test_final_generation_budget_survives_slow_retrieval(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = [100.0]
    monkeypatch.setattr(generation, 'monotonic', lambda: clock[0])

    def slow_retrieve(*args: object, **kwargs: object) -> list[retrieval.ContextChunk]:
        clock[0] += 22
        return [context()]

    def generate(system: str, user: str, schema: dict[str, object], *, deadline: float, max_tokens: int) -> str:
        assert deadline - clock[0] >= 35
        return '{"exercises": [], "precautions": []}'

    monkeypatch.setattr(retrieval, 'retrieve_context', slow_retrieve)
    monkeypatch.setattr(generation.cloudflare_ai, 'generate_json', generate)
    generation.generate_plan(request())


def test_protocol_phases_split_across_continued_pages() -> None:
    from types import SimpleNamespace

    from rag.book_chunks import build_chunks

    def block(lines: list[str], page: int, kind: str = 'text', level: int = 0) -> SimpleNamespace:
        return SimpleNamespace(lines=lines, page=page, kind=kind, level=level, region='main',
                               source_id=f'p{page}-{lines[0]}', closes_callout=False)

    parents, children = build_chunks([
        block(['Shoulder'], 0, 'heading', 1),
        block(['Frozen Shoulder Rehabilitation Protocol'], 0, 'heading', 2),
        block(['Phase I: Weeks 0–8', 'Early care.'], 0),
        block(['Frozen Shoulder Rehabilitation Protocol—cont’d'], 1, 'heading', 2),
        block(['Continue early care.'], 1),
        block(['Phase II: Weeks 8–16', 'Table slides.'], 1),
        block(['Phase III: Months 4 and Beyond', 'Wall walks.'], 2),
    ], 'book', 'a' * 64)
    assert len(parents) == 3
    assert [parent.heading_path[-1].split(':')[0] for parent in parents] == ['Phase I', 'Phase II', 'Phase III']
    assert all(parent.heading_path[:2] == ['Shoulder', 'Frozen Shoulder Rehabilitation Protocol'] for parent in parents)
    assert parents[0].page_start == 1 and parents[0].page_end == 2
    assert 'Table slides' not in parents[0].text
    assert all(child.source_ids for child in children)


def test_controlled_motion_prefers_phase_ii_over_late_gym_drills(monkeypatch: pytest.MonkeyPatch) -> None:
    from time import monotonic

    from qdrant_client import QdrantClient, models

    vector = [1.0] + [0.0] * 383
    client = QdrantClient(':memory:')
    client.create_collection('book', vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))
    client.upsert('book', [models.PointStruct(id=i, vector=vector, payload={
        'book': 'book', 'text': text, 'page_start': 1, 'page_end': 1,
        'heading_path': ['Posterior Instability Protocol', phase]})
        for i, (phase, text) in enumerate([
            ('Phase V', 'Seated cable row.'), ('Phase IVb', 'Lat pull-downs.'),
            ('Phase II', 'Table slides.'), ('Phase III', 'Scapular clocks.'), ('Phase IVa', 'Wall walks.')])])
    monkeypatch.setattr(client, 'close', lambda: None)
    monkeypatch.setattr(retrieval, '_qdrant', lambda: client)
    monkeypatch.setattr(retrieval.cloudflare_ai, 'create_embeddings', lambda *args, **kwargs: [vector])
    monkeypatch.setattr(retrieval.cloudflare_ai, 'rerank', lambda query, contexts, **kwargs:
                        [0.99 if 'row' in text or 'pull-down' in text else 0.5 for text in contexts])
    result = retrieval._search('Posterior shoulder instability',
        retrieval.Search(1, 'workouts', 'exercises', rehab_phase='controlled_motion'), ('book',), monotonic() + 10)
    assert {chunk.payload.text for chunk in result.chunks} == {'Table slides.', 'Scapular clocks.', 'Wall walks.'}


def test_shoulder_ligatures_use_font_subset_mapping() -> None:
    from pathlib import Path

    from rag.book_preprocessor import _restore_pdf_glyphs

    profile = json.loads((Path(__file__).parents[1] / 'src/rag/profiles/shoulder-2.json').read_text())
    repairs = profile['glyph_replacements']
    font = 'AHMLANå¼«MinionPro-Regul'
    fonts = ['VZDVDC+AHMLANå¼«MinionPro-Regular', 'BKAMFW+AHMLANå¼«MinionPro-Regular']
    text = 'rotator cu\ue01d in\ue01bammation \ue01bexion \ue01cerabands a\ue01eer'
    assert _restore_pdf_glyphs(text, font, fonts, repairs) == 'rotator cuff inflammation flexion Therabands after'
    assert _restore_pdf_glyphs('cu\ue01b', font, ['XKHQQP+AHMLANå¼«MinionPro-Regular'], repairs) == 'cuff'


@pytest.mark.parametrize('value', ['None', 'NONE', ' N/A ', 'n/a'])
def test_placeholder_instructions_are_empty(value: str) -> None:
    exercise = generation.Exercise(name='Table slides', instructions=value, source_section_id='parent',
        source_book='book', source_page_start=1, source_page_end=1, evidence_quote='Table slides.')
    assert exercise.instructions == ''


def test_no_equipment_preference_is_in_final_model_prompt(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(retrieval, 'retrieve_context', lambda *args, **kwargs: [context()])

    def generate(system: str, user: str, schema: dict[str, object], **kwargs: object) -> str:
        assert 'no-equipment' in system
        assert 'bodyweight' in system
        assert 'No equipment preferred.' in user
        return '{"exercises": [], "precautions": []}'

    monkeypatch.setattr(generation.cloudflare_ai, 'generate_json', generate)
    generation.generate_plan(request())


def test_quote_fallback_requires_eighty_five_percent() -> None:
    words = [f'word{number}' for number in range(20)]
    quote = ' '.join(words)
    assert generation._quote_supported(quote, ' '.join(words[:17]))
    assert not generation._quote_supported(quote, ' '.join(words[:16]))
