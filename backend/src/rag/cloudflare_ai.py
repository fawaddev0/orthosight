"""Typed REST client for Cloudflare Workers AI models used by the RAG pipeline."""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from time import monotonic, sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv
from pydantic import BaseModel, ValidationError

CLOUDFLARE_API_ROOT = "https://api.cloudflare.com/client/v4/accounts"
EMBEDDING_MODEL = "@cf/baai/bge-small-en-v1.5"
RERANKER_MODEL = "@cf/baai/bge-reranker-base"
GENERATION_MODEL = "@cf/google/gemma-4-26b-a4b-it"
MAX_UNAVAILABLE_RETRIES = 3
logger = logging.getLogger(__name__)

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


class EmbeddingResult(BaseModel):
    data: list[list[float]]


class RerankResultItem(BaseModel):
    id: int
    score: float


class RerankResult(BaseModel):
    response: list[RerankResultItem]


class GenerationMessage(BaseModel):
    content: str | None = None


class GenerationChoice(BaseModel):
    message: GenerationMessage


class GenerationResult(BaseModel):
    response: str | None = None
    choices: list[GenerationChoice] = []


class CloudflareError(RuntimeError):
    def __init__(self, status_code: int) -> None:
        self.status_code = status_code
        super().__init__(f"Cloudflare Workers AI request failed with HTTP {status_code}")


class CloudflareUnavailable(RuntimeError):
    """Workers AI is temporarily unavailable after the retry budget."""


class CloudflareIssue(BaseModel):
    code: int


class CloudflareEnvelope(BaseModel):
    result: object
    success: bool


class CloudflareFailure(BaseModel):
    errors: list[CloudflareIssue] = []


def _retryable_http(error: HTTPError) -> bool:
    if error.code == 429:
        try:
            failure = CloudflareFailure.model_validate_json(error.read(8192))
        except (ValidationError, OSError):
            return True
        return all(issue.code != 3036 for issue in failure.errors)  # Daily quota does not recover here.
    return error.code == 408 or 500 <= error.code < 600


def _post[ResultModel: BaseModel](
    model_id: str, payload: dict[str, object], response_model: type[ResultModel], *, deadline: float | None = None,
) -> ResultModel:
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
    default_timeout = 180 if model_id == GENERATION_MODEL else 60
    for attempt in range(MAX_UNAVAILABLE_RETRIES + 1):
        timeout = default_timeout if deadline is None else min(default_timeout, deadline - monotonic())
        if timeout <= 0:
            raise TimeoutError("Workers AI request budget expired")
        try:
            with urlopen(request, timeout=timeout) as response:
                body = response.read()
            break
        except HTTPError as exc:
            with exc:
                retryable = _retryable_http(exc)
            if not retryable:
                raise CloudflareError(exc.code) from exc
            if attempt == MAX_UNAVAILABLE_RETRIES:
                raise CloudflareUnavailable(f"Workers AI model unavailable: {model_id}") from exc
        except (URLError, TimeoutError) as exc:
            if attempt == MAX_UNAVAILABLE_RETRIES:
                raise CloudflareUnavailable(f"Workers AI model unavailable: {model_id}") from exc

        backoff = 0.25 * 2**attempt
        if deadline is not None and monotonic() + backoff >= deadline:
            raise TimeoutError("Workers AI retry budget expired")
        logger.warning("Retrying unavailable Workers AI model %s (%d/%d)", model_id, attempt + 1, MAX_UNAVAILABLE_RETRIES)
        sleep(backoff)
    else:
        raise AssertionError("Workers AI retry loop exited without a result")

    try:
        envelope = CloudflareEnvelope.model_validate_json(body)
        result = response_model.model_validate(envelope.result)
    except ValidationError as exc:
        raise RuntimeError("Cloudflare Workers AI returned an invalid response") from exc
    if not envelope.success:
        raise RuntimeError("Cloudflare Workers AI reported request failure")
    return result


def create_embeddings(texts: list[str], *, deadline: float | None = None) -> list[list[float]]:
    """Return Cloudflare BGE Small embeddings for input texts."""
    if not texts:
        return []
    result = _post(EMBEDDING_MODEL, {"text": texts}, EmbeddingResult, deadline=deadline)
    return result.data


def rerank(query: str, contexts: list[str], *, deadline: float | None = None) -> list[float]:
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
        deadline=deadline,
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


def generate_json(system: str, user: str, schema: dict[str, object], *, deadline: float, max_tokens: int) -> str:
    result = _post(
        GENERATION_MODEL,
        {
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "response_format": {"type": "json_schema", "json_schema": schema},
            "temperature": 0.0,
            "chat_template_kwargs": {"enable_thinking": False},
            "max_completion_tokens": max_tokens,
        },
        GenerationResult,
        deadline=deadline,
    )
    if result.response is not None:
        return result.response.strip()
    if result.choices and (content := result.choices[0].message.content) is not None:
        return content.strip()
    raise ValueError("Cloudflare returned no structured response")
