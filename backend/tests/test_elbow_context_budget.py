import json

import pytest

from decision_tree.models import DiagnosisNode
from rag import agentic_retrieval as retrieval
from rag import response_generator as generation


@pytest.mark.parametrize('condition', ['Lateral elbow tendinopathy (tennis elbow)', 'Medial elbow tendinopathy (golfer’s elbow)'])
def test_elbow_bypasses_family_and_phase_filters(monkeypatch: pytest.MonkeyPatch, condition: str) -> None:
    chunk = retrieval.ContextChunk(book='elbow-1', heading_path=['Elbow', 'Phase V'],
        text='Wrist extension exercise. Stop if pain increases.', matches=[], section_id='parent', page_start=1, page_end=1)
    def get_context(condition: str, rehab_phase: str | None, limitations: list[str], *, deadline: float) -> list[retrieval.ContextChunk]:
        assert rehab_phase is None
        return [chunk]
    def generate(system: str, user: str, schema: dict[str, object], **kwargs: object) -> str:
        assert json.loads(user)['chunks'][0]['section_id'] == 'parent'
        assert 'controlled_motion prioritizes' not in system
        return json.dumps({'exercises': [{'name': 'Wrist extension exercise', 'sets': None, 'reps': None,
            'instructions': 'Move gently.', 'source_section_id': 'parent', 'evidence_quote': 'Wrist extension exercise.'}],
            'precautions': [{'text': 'Stop if pain increases.', 'source_section_id': 'parent',
                             'evidence_quote': 'Stop if pain increases.'}]})
    monkeypatch.setattr(retrieval, 'retrieve_context', get_context)
    monkeypatch.setattr(generation.cloudflare_ai, 'generate_json', generate)
    req = generation.AnswerRequest(diagnosis=DiagnosisNode(id='elbow', type='diagnosis', title=condition,
        primaryDiagnosis=condition, differentials=(), confidenceScore=90), rehab_phase='controlled_motion',
        patient_history='Synthetic', questionnaire=[generation.QuestionnaireResponse(question_id='q',question='Pain?',answer='Yes')])
    assert generation.generate_plan(req).status == 'ready'


def test_context_window_reserves_completion_and_accepts_large_parent() -> None:
    assert generation.MODEL_CONTEXT_TOKENS == 256000
    budget = generation.MODEL_CONTEXT_TOKENS - generation.FINAL_COMPLETION_TOKENS - generation.CONTEXT_FRAMING_RESERVE
    chunk = retrieval.ContextChunk(book='b', heading_path=[], text='a' * 25000, matches=[], section_id='s')
    assert json.loads(retrieval.context_json([chunk], budget))[0]['text'] == chunk.text
    assert budget < generation.MODEL_CONTEXT_TOKENS
