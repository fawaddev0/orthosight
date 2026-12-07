"""Validate the generation transport without external requests."""

import json
from io import BytesIO
from urllib.error import HTTPError
from urllib.request import Request

import pytest

from rag import cloudflare_ai
from rag.response_generator import CloudflareGenerator


def test_generation_uses_gemma_and_schema_without_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.setenv('CLOUDFLARE_ACCOUNT_ID', 'test-account')
    monkeypatch.setenv('CLOUDFLARE_WORKER_AI_TOKEN', 'test-token')
    observed: list[dict[str, object]] = []

    def respond(request: Request, *, timeout: int) -> BytesIO:
        assert request.full_url.endswith('/ai/run/@cf/google/gemma-4-26b-a4b-it')
        assert request.data is not None
        observed.append(json.loads(request.data))
        return BytesIO(json.dumps({'success': True, 'result': {'choices': [
            {'message': {'content': '{"exercises": [], "precautions": []}'}, 'finish_reason': 'stop'}
        ]}}).encode())

    monkeypatch.setattr(cloudflare_ai, 'urlopen', respond)
    generator = CloudflareGenerator()
    assert generator.count_tokens('system', 'user') >= len('systemuser')
    assert not observed
    assert json.loads(generator.generate('system', 'user')) == {'exercises': [], 'precautions': []}
    assert observed[0]['messages'] == [{'role': 'system', 'content': 'system'}, {'role': 'user', 'content': 'user'}]
    assert observed[0]['response_format']['type'] == 'json_schema'


@pytest.mark.parametrize('choice', [
    {'message': {'content': ''}, 'finish_reason': 'stop'},
    {'message': {'content': '{"partial":'}, 'finish_reason': 'length'},
])
def test_generation_rejects_empty_or_truncated_output(monkeypatch: pytest.MonkeyPatch, choice: dict[str, object]) -> None:
    monkeypatch.setenv('CLOUDFLARE_ACCOUNT_ID', 'test-account')
    monkeypatch.setenv('CLOUDFLARE_WORKER_AI_TOKEN', 'test-token')

    def respond(request: Request, *, timeout: int) -> BytesIO:
        return BytesIO(json.dumps({'success': True, 'result': {'choices': [choice]}}).encode())

    monkeypatch.setattr(cloudflare_ai, 'urlopen', respond)
    with pytest.raises(ValueError):
        CloudflareGenerator().generate('system', 'user')


@pytest.mark.parametrize('status, expected_calls', [(503, 3), (401, 1)])
def test_generation_bounds_retries(monkeypatch: pytest.MonkeyPatch, status: int, expected_calls: int) -> None:
    monkeypatch.setenv('CLOUDFLARE_ACCOUNT_ID', 'test-account')
    monkeypatch.setenv('CLOUDFLARE_WORKER_AI_TOKEN', 'test-token')
    calls: list[int] = []

    def fail(request: Request, *, timeout: int) -> BytesIO:
        calls.append(status)
        raise HTTPError(request.full_url, status, 'Synthetic failure', {}, None)

    monkeypatch.setattr(cloudflare_ai, 'urlopen', fail)
    monkeypatch.setattr(cloudflare_ai, 'sleep', lambda delay: None)
    with pytest.raises(cloudflare_ai.CloudflareAIError):
        CloudflareGenerator().generate('system', 'user')
    assert len(calls) == expected_calls


def test_exhausted_overload_returns_503(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi import HTTPException

    from api import main
    from decision_tree.models import DiagnosisNode
    from rag.response_generator import AnswerRequest, QuestionnaireResponse

    def fail(request: AnswerRequest) -> None:
        raise cloudflare_ai.CloudflareAIError(503)

    monkeypatch.setattr(main, 'generate_plan', fail)
    diagnosis = main.decision_tree.get_node('4820')
    assert isinstance(diagnosis, DiagnosisNode)
    request = AnswerRequest(diagnosis=diagnosis, patient_history='Synthetic history', questionnaire=[
        QuestionnaireResponse(question_id='q', question='Pain?', answer='Mild')])
    with pytest.raises(HTTPException) as caught:
        main.get_exercise_plan(request)
    assert caught.value.status_code == 503
    assert caught.value.headers == {'Retry-After': '10'}
