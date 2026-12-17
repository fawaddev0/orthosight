from time import monotonic
from unittest.mock import patch

from qdrant_client import QdrantClient, models

from rag import agentic_retrieval, cloudflare_ai


def test_search_retains_eligible_hits_after_excluded_candidates() -> None:
    client = QdrantClient(':memory:')
    client.create_collection('book', vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))
    vector = [1.0] + [0.0] * 383
    payload = {'book': 'book', 'page_start': 1, 'page_end': 1}
    points = [models.PointStruct(id=index, vector=vector, payload={**payload, 'text': f'excluded {index}',
              'heading_path': ['Postoperative Management']}) for index in range(12)]
    points.append(models.PointStruct(id=13, vector=[0.9, 0.4] + [0.0] * 382,
                  payload={**payload, 'text': 'Eligible treatment.', 'heading_path': ['Treatment']}))
    client.upsert('book', points=points)
    with patch.object(client, 'close'), patch.object(agentic_retrieval, '_qdrant', return_value=client), \
         patch.object(cloudflare_ai, 'create_embeddings', return_value=[vector]), \
         patch.object(cloudflare_ai, 'rerank', side_effect=RuntimeError('unavailable')):
        result = agentic_retrieval._search('Frozen shoulder', agentic_retrieval.Search(1, 'workouts', 'exercises'),
                                           ('book',), monotonic() + 10)
    assert [item.payload.text for item in result.chunks] == ['Eligible treatment.']
    client.close()


def test_search_anchors_query_and_keeps_complete_phrase() -> None:
    client = QdrantClient(':memory:')
    client.create_collection('book', vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE))
    vector = [1.0] + [0.0] * 383
    with patch.object(client, 'close'), patch.object(agentic_retrieval, '_qdrant', return_value=client), \
         patch.object(cloudflare_ai, 'create_embeddings', return_value=[vector]) as embed:
        agentic_retrieval._search('Frozen shoulder', agentic_retrieval.Search(1, 'workouts', 'exercises'),
                                  ('book',), monotonic() + 10)
        assert embed.call_args.args[0][0].endswith('Frozen shoulder exercises')
        agentic_retrieval._search('Frozen shoulder', agentic_retrieval.Search(2, 'workouts', 'Frozen shoulder exercises'),
                                  ('book',), monotonic() + 10)
        assert embed.call_args.args[0][0].endswith('Frozen shoulder exercises')
        assert embed.call_args.args[0][0].count('Frozen shoulder') == 1
    client.close()


def test_agentic_rejects_unsourced_model_output() -> None:
    import json
    from decision_tree.models import DiagnosisNode
    from rag.response_generator import AnswerRequest, QuestionnaireResponse, generate_plan

    request = AnswerRequest(diagnosis=DiagnosisNode(id='test', type='diagnosis', title='Frozen shoulder',
        primaryDiagnosis='Frozen shoulder', differentials=(), confidenceScore=90), patient_history='Synthetic',
        questionnaire=[QuestionnaireResponse(question_id='test', question='Test?', answer='Yes')])
    source = agentic_retrieval.ContextChunk(section_id='source', book='book', heading_path=['Treatment'],
        page_start=1, page_end=1, text='The passage has no exercise.', matches=[])
    answer = {'exercises': [{'name': 'Invented action', 'instructions': 'Invented instruction',
        'sets': None, 'reps': None, 'source_section_id': 'source', 'evidence_quote': 'The passage has no exercise.'}],
        'precautions': []}
    with patch.object(agentic_retrieval, 'retrieve_context', return_value=[source]), \
         patch.object(cloudflare_ai, 'generate_json', return_value=json.dumps(answer)):
        plan = generate_plan(request)
    assert plan.status == 'insufficient_evidence'
    assert plan.exercises == []


def test_pdf_index_retains_boxed_precaution_and_table(tmp_path) -> None:
    import json
    import pymupdf
    from rag.book_preprocessor import Config, process_book

    path = tmp_path / 'book.pdf'
    with pymupdf.open() as doc:
        page = doc.new_page()
        page.insert_text((70, 90), 'Main paragraph for the clinical source.', fontsize=11)
        page.draw_rect((62, 174, 480, 292))
        page.insert_text((78, 215), 'BOXED PRECAUTION MARKER appears inside this rectangle.', fontsize=11)
        for x in (70, 250, 420):
            page.draw_line((x, 365), (x, 438))
        for y in (365, 390, 414, 438):
            page.draw_line((70, y), (420, y))
        for index, row in enumerate([('Plan', 'Dose'), ('TABLE ROW MARKER', '11'), ('Other', '12')]):
            page.insert_text((80, 382 + index * 24), row[0], fontsize=10)
            page.insert_text((260, 382 + index * 24), row[1], fontsize=10)
        doc.save(path)
    process_book(path, tmp_path / 'output', Config(ocr=False))
    output = tmp_path / 'output' / 'book'
    for name in ('sections.jsonl', 'parents.jsonl', 'children.jsonl'):
        records = [json.loads(line) for line in (output / name).read_text().splitlines()]
        text = ' '.join(item['text'] for item in records)
        assert 'BOXED PRECAUTION MARKER' in text
        assert 'TABLE ROW MARKER' in text
        assert 'Dose: 11' in text


def test_valid_proposal_survives_malformed_sibling() -> None:
    import json
    from decision_tree.models import DiagnosisNode
    from rag.response_generator import AnswerRequest, QuestionnaireResponse, generate_plan

    request = AnswerRequest(diagnosis=DiagnosisNode(id='test', type='diagnosis', title='Frozen shoulder',
        primaryDiagnosis='Frozen shoulder', differentials=(), confidenceScore=90), patient_history='Synthetic',
        questionnaire=[QuestionnaireResponse(question_id='test', question='Test?', answer='Yes')])
    quote = 'Pendulum exercise. Move the arm gently.'
    source = agentic_retrieval.ContextChunk(section_id='source', book='book', heading_path=['Treatment'],
        page_start=1, page_end=1, text=quote, matches=[])
    answer = {'exercises': [{'name': 'Pendulum exercise', 'instructions': 'Move the arm gently.',
        'sets': None, 'reps': None, 'source_section_id': 'source', 'evidence_quote': quote},
        {'name': 'Malformed'}], 'precautions': []}
    with patch.object(agentic_retrieval, 'retrieve_context', return_value=[source]), \
         patch.object(cloudflare_ai, 'generate_json', return_value=json.dumps(answer)):
        plan = generate_plan(request)
    assert plan.status == 'ready'
    assert [exercise.name for exercise in plan.exercises] == ['Pendulum exercise']


def test_citation_selects_matching_window_for_same_parent() -> None:
    import json
    from decision_tree.models import DiagnosisNode
    from rag.response_generator import AnswerRequest, QuestionnaireResponse, generate_plan

    request = AnswerRequest(diagnosis=DiagnosisNode(id='test', type='diagnosis', title='Frozen shoulder',
        primaryDiagnosis='Frozen shoulder', differentials=(), confidenceScore=90), patient_history='Synthetic',
        questionnaire=[QuestionnaireResponse(question_id='test', question='Test?', answer='Yes')])
    quote = 'Pendulum exercise. Move the arm gently.'
    first = agentic_retrieval.ContextChunk(section_id='parent', book='book', heading_path=['Treatment'],
        page_start=1, page_end=1, text=quote, matches=[])
    second = first.model_copy(update={'text': 'A different parent window.'})
    answer = {'exercises': [{'name': 'Pendulum exercise', 'instructions': 'Move the arm gently.',
        'sets': None, 'reps': None, 'source_section_id': 'parent', 'evidence_quote': quote}], 'precautions': []}
    with patch.object(agentic_retrieval, 'retrieve_context', return_value=[first, second]), \
         patch.object(cloudflare_ai, 'generate_json', return_value=json.dumps(answer)):
        plan = generate_plan(request)
    assert plan.status == 'ready'
    assert plan.exercises[0].evidence_quote == quote
