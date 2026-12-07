"""Provider contract for exercise-plan generation."""
import json

import pytest

from rag import cloudflare_ai
from rag.response_generator import GemmaGenerator


def test_gemma_generator_sends_patient_context_and_schema(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, object] = {}
    def fake_post(model: str, payload: dict[str, object], response_model: type[cloudflare_ai.GenerationResult]) -> cloudflare_ai.GenerationResult:
        captured.update(model=model, payload=payload)
        return response_model(response='{"exercises":[],"precautions":[]}')
    monkeypatch.setattr(cloudflare_ai, '_post', fake_post)
    raw = GemmaGenerator().generate('system', 'patient context and source')
    assert json.loads(raw) == {'exercises': [], 'precautions': []}
    assert captured['model'] == '@cf/google/gemma-4-26b-a4b-it'
    payload = captured['payload']
    assert isinstance(payload, dict)
    assert 'patient context and source' in json.dumps(payload)
    assert 'response_format' in payload
    assert payload['chat_template_kwargs'] == {'enable_thinking': False}


def test_gemma_token_budget_is_conservative_for_unicode() -> None:
    generator = GemmaGenerator()
    assert generator.count_tokens('a', 'é') >= len('aé'.encode())
