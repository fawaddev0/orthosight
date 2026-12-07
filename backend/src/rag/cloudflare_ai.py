"""Typed REST client for Cloudflare Workers AI models used by the RAG pipeline."""

from __future__ import annotations

import json
import os
from pathlib import Path
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv
from pydantic import BaseModel, ValidationError

CLOUDFLARE_API_ROOT = "https://api.cloudflare.com/client/v4/accounts"
EMBEDDING_MODEL = "@cf/baai/bge-small-en-v1.5"
RERANKER_MODEL = "@cf/baai/bge-reranker-base"
GENERATION_MODEL = "@cf/google/gemma-4-26b-a4b-it"

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


class EmbeddingResult(BaseModel):
    data: list[list[float]]


class RerankResultItem(BaseModel):
    id: int
    score: float


class RerankResult(BaseModel):
    response: list[RerankResultItem]


class CloudflareEnvelope(BaseModel):
    result: object
    success: bool


class ChatMessage(BaseModel):
    content: str | None = None


class ChatChoice(BaseModel):
    message: ChatMessage
    finish_reason: str | None = None


class ChatResult(BaseModel):
    choices: list[ChatChoice]


class CloudflareAIError(RuntimeError):
    def __init__(self, status_code: int) -> None:
        self.status_code = status_code
        super().__init__(f"Cloudflare Workers AI request failed with HTTP {status_code}")


def _post[ResultModel: BaseModel](model_id: str, payload: dict[str, object], response_model: type[ResultModel]) -> ResultModel:
    account_id = os.environ.get("CLOUDFLARE_ACCOUNT_ID")
    token = os.environ.get("CLOUDFLARE_WORKER_AI_TOKEN")
    if not account_id or not token:
        raise RuntimeError("CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_WORKER_AI_TOKEN are required")

    request = Request(
        f"{CLOUDFLARE_API_ROOT}/{account_id}/ai/run/{model_id}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=60) as response:
            body = response.read()
    except HTTPError as exc:
        raise CloudflareAIError(exc.code) from exc
    except URLError as exc:
        raise RuntimeError("Cloudflare Workers AI request failed") from exc

    try:
        envelope = CloudflareEnvelope.model_validate_json(body)
        result = response_model.model_validate(envelope.result)
    except ValidationError as exc:
        raise RuntimeError("Cloudflare Workers AI returned an invalid response") from exc
    if not envelope.success:
        raise RuntimeError("Cloudflare Workers AI reported request failure")
    return result


def generate_json(system: str, user: str, schema: dict[str, object], *, model: str = GENERATION_MODEL) -> str:
    """Generate structured output with bounded retries for temporary overload."""
    payload: dict[str, object] = {
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "response_format": {"type": "json_schema", "json_schema": {"name": "response", "schema": schema}},
        "temperature": 0,
        "max_completion_tokens": 4096,
        "chat_template_kwargs": {"enable_thinking": False},
    }
    for attempt in range(3):
        try:
            result = _post(model, payload, ChatResult)
            break
        except CloudflareAIError as exc:
            if exc.status_code not in (408, 429, 500, 502, 503, 504) or attempt == 2:
                raise
            sleep(attempt + 1)
    else:
        raise RuntimeError("Cloudflare generation retries exhausted")
    if not result.choices:
        raise ValueError("Cloudflare returned no exercise-plan response")
    choice = result.choices[0]
    if choice.finish_reason != "stop" or not choice.message.content or not choice.message.content.strip():
        raise ValueError("Cloudflare returned an empty or incomplete response")
    return choice.message.content.strip()


def create_embeddings(texts: list[str]) -> list[list[float]]:
    """Return Cloudflare BGE Small embeddings for input texts."""
    if not texts:
        return []
    result = _post(EMBEDDING_MODEL, {"text": texts}, EmbeddingResult)
    return result.data


def rerank(query: str, contexts: list[str]) -> list[float]:
    """Return relevance scores in the same order as input contexts."""
    if not contexts:
        return []
    result = _post(
        RERANKER_MODEL,
        {
            "query": query,
            "contexts": [{"text": context} for context in contexts],
            "top_k": len(contexts),
        },
        RerankResult,
    )
    scores = [0.0] * len(contexts)
    seen_ids: set[int] = set()
    for item in result.response:
        if item.id < 0 or item.id >= len(contexts) or item.id in seen_ids:
            raise RuntimeError("Cloudflare Workers AI returned an invalid reranker context index")
        seen_ids.add(item.id)
        scores[item.id] = item.score
    if len(seen_ids) != len(contexts):
        raise RuntimeError("Cloudflare Workers AI returned incomplete reranker results")
    return scores
