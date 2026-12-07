"""Capture provisional live plans and replay them without network access."""

from __future__ import annotations

import hashlib
import json
import logging
import os
import socket
import subprocess
import time
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path

from qdrant_client import QdrantClient

from rag.cloudflare_ai import EMBEDDING_MODEL, RERANKER_MODEL, CloudflareAIError
from rag.evaluation.models import Case, CaseSet
from rag.evaluation.scoring import (
    ReferenceResult,
    check_grounding,
    score_exercise,
    score_precaution,
    score_references,
    score_retrieval,
)
from rag.response_generator import (
    DEFAULT_MODEL_ID,
    MAX_PROMPT_TOKENS,
    MAX_QUOTE_CHARS,
    CloudflareGenerator,
    PlanResponse,
    generate_plan,
)
from rag.retriever import (
    CANDIDATE_LIMIT,
    CONDITION_QUERIES,
    QDRANT_SEARCH_LIMIT,
    RESULT_LIMIT,
    RetrievedSection,
    retrieve,
)


def preflight(cases: CaseSet) -> dict[str, ReferenceResult]:
    return {case.id: score_references(case) for case in cases.cases}


class RecordingGenerator:
    def __init__(self) -> None:
        self.inner = CloudflareGenerator()
        self.calls: list[dict[str, object]] = []

    def count_tokens(self, system: str, user: str) -> int:
        count = self.inner.count_tokens(system, user)
        self.calls.append({"operation": "count_tokens", "count": count})
        return count

    def generate(self, system: str, user: str) -> str:
        raw = self.inner.generate(system, user)
        self.calls.append({"operation": "generate", "system": system, "prompt": user, "raw": raw})
        return raw


class LogRecorder(logging.Handler):
    def __init__(self) -> None:
        super().__init__(logging.INFO)
        self.events: list[object] = []

    def emit(self, record: logging.LogRecord) -> None:
        try:
            self.events.append(json.loads(record.getMessage()))
        except ValueError:
            self.events.append({"message": record.getMessage()})


def _live(case: Case, trace: dict[str, object]) -> PlanResponse:
    socket.setdefaulttimeout(30)
    client = QdrantClient(url=os.environ["QDRANT_URL"], api_key=os.environ.get("QDRANT_API_KEY"), timeout=30)
    generator = RecordingGenerator()
    trace["generator_calls"] = generator.calls

    def retrieve_recorded(condition_id: str) -> list[RetrievedSection]:
        hits = retrieve(condition_id, client=client, rehab_phase=case.request.rehab_phase)
        trace["reranked_sections"] = [
            {"score": hit.score, "section": hit.section.model_dump()} for hit in hits
        ]
        return hits

    recorder = LogRecorder()
    loggers = [logging.getLogger("rag.retriever"), logging.getLogger("rag.response_generator")]
    previous = [logger.level for logger in loggers]
    for logger in loggers:
        logger.addHandler(recorder)
        logger.setLevel(logging.INFO)
    trace["events"] = recorder.events
    try:
        return generate_plan(case.request, retrieve_sections=retrieve_recorded, generator=generator)
    finally:
        for logger, level in zip(loggers, previous, strict=True):
            logger.removeHandler(recorder)
            logger.setLevel(level)


def _result(
    case: Case, response: PlanResponse | None, error: str | None, trace: dict[str, object]
) -> dict[str, object]:
    assertions: list[dict[str, str]] = []
    for assertion in case.assertions:
        if assertion.status == "unresolved":
            status = "UNVERIFIED"
        elif response is None:
            status = "NOT_EVALUATED"
        elif assertion.kind == "precaution" and not response.precautions or assertion.kind == "exercise" and not response.exercises:
            status = "FAIL"
        else:
            status = "NOT_SCORED"
        assertions.append({"id": assertion.id, "status": status})
    sections: list[tuple[str, str]] = []
    metadata: dict[str, tuple[str, int, int]] = {}
    raw_sections = trace.get("reranked_sections")
    if isinstance(raw_sections, list):
        for entry in raw_sections:
            if isinstance(entry, dict) and isinstance(entry.get("section"), dict):
                section = entry["section"]
                if isinstance(section.get("section_id"), str) and isinstance(section.get("text"), str):
                    sections.append((section["section_id"], section["text"]))
                    if (isinstance(section.get("book"), str) and isinstance(section.get("page_start"), int)
                        and isinstance(section.get("page_end"), int)):
                        metadata[section["section_id"]] = (section["book"], section["page_start"], section["page_end"])
    selected: list[str] = []
    calls = trace.get("generator_calls")
    if isinstance(calls, list):
        for call in calls:
            if isinstance(call, dict) and call.get("operation") == "generate" and isinstance(call.get("prompt"), str):
                payload = json.loads(call["prompt"])
                selected = [item["section_id"] for item in payload.get("evidence", [])]
    selected_sources = {
        key: (*metadata[key], text)
        for key, text in sections if key in selected and key in metadata
    }
    if response is not None:
        for assertion, result in zip(case.assertions, assertions, strict=True):
            if assertion.status == "verified" and assertion.kind == "precaution" and assertion.aliases:
                result["status"] = "PASS" if any(
                    score_precaution(assertion, item, selected_sources)
                    for item in response.precautions
                ) else "FAIL"
            elif assertion.status == "verified" and assertion.kind == "exercise" and assertion.aliases and not assertion.concepts:
                result["status"] = "PASS" if any(
                    score_exercise(assertion, item, selected_sources)
                    for item in response.exercises
                ) else "FAIL"
    return {
        "retrieval": (
            {item.id: {"status": "NOT_EVALUATED", "rank": None, "selected": False} for item in case.assertions}
            if error else score_retrieval(case, sections, selected)
        ),
        "grounding": [
            {"name": item.name, "issues": check_grounding(item, {key: text for key, text in sections if key in selected}, metadata)}
            for item in response.exercises
        ] if response is not None else None,
        "case_id": case.id,
        "status": "ENVIRONMENT_ERROR" if error else "UNVERIFIED",
        "error": error,
        "assertions": assertions,
        "response": response.model_dump(exclude_unset=True) if response is not None else None,
    }


def capture_one(case: Case, generate: Callable[[Case], PlanResponse] | None = None) -> tuple[dict[str, object], dict[str, object]]:
    """Capture one case; unresolved assertions cannot pass."""
    trace: dict[str, object] = {}
    attempts: list[dict[str, object]] = []
    start = time.monotonic()
    result: dict[str, object] = {}
    for attempt_number in range(2):
        attempt_trace: dict[str, object] = {}
        try:
            response = generate(case) if generate else _live(case, attempt_trace)
            result = _result(case, response, None, attempt_trace)
            attempts.append({"number": attempt_number + 1, "status": "completed", "trace": attempt_trace})
            trace.update(attempt_trace)
            break
        except Exception as exc:  # noqa: BLE001 - retain results after service errors
            message = str(exc)
            for name in ("QDRANT_API_KEY", "CLOUDFLARE_WORKER_AI_TOKEN", "GEMINI_API_KEY"):
                secret = os.environ.get(name)
                if secret:
                    message = message.replace(secret, "[redacted]")
            error = f"{type(exc).__name__}: {message[:500]}"
            attempts.append({"number": attempt_number + 1, "error": error, "trace": attempt_trace})
            trace.update(attempt_trace)
            transient = isinstance(exc, (TimeoutError, ConnectionError)) or (
                isinstance(exc, CloudflareAIError) and (exc.status_code == 429 or exc.status_code >= 500)
            )
            if not transient or attempt_number == 1:
                result = _result(case, None, error, attempt_trace)
                break
    trace["attempts"] = attempts
    trace["elapsed_seconds"] = time.monotonic() - start
    return result, trace



def capture_run(
    cases: CaseSet,
    output: Path,
    *,
    repetitions: int = 1,
    generate: Callable[[Case], PlanResponse] | None = None,
) -> list[dict[str, object]]:
    if repetitions < 1:
        raise ValueError("repetitions must be positive")
    output.mkdir(parents=True, exist_ok=False)
    fixture = cases.model_dump_json(indent=2, by_alias=True)
    (output / "cases.json").write_text(fixture, encoding="utf-8")
    revision = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=False).stdout.strip()
    evidence_path = Path(__file__).resolve().parents[3] / "tests/fixtures/rag_eval/source_evidence.json"
    evidence = evidence_path.read_bytes()
    (output / "source_evidence.json").write_bytes(evidence)
    code_dir = Path(__file__).resolve().parents[1]
    code_paths = [code_dir / name for name in ("retriever.py", "response_generator.py", "cloudflare_ai.py", "embedding_generator.py")]
    code_paths.extend(sorted(Path(__file__).resolve().parent.glob("*.py")))
    manifest = {
        "created_utc": datetime.now(UTC).isoformat(),
        "revision": revision,
        "fixture_sha256": hashlib.sha256(fixture.encode()).hexdigest(),
        "queries": CONDITION_QUERIES,
        "evidence_sha256": hashlib.sha256(evidence).hexdigest(),
        "code_sha256": {str(path.relative_to(code_dir.parent.parent)): hashlib.sha256(path.read_bytes()).hexdigest() for path in code_paths},
        "models": {"embedding": EMBEDDING_MODEL, "reranker": RERANKER_MODEL, "generator": os.environ.get("CLOUDFLARE_GENERATION_MODEL", DEFAULT_MODEL_ID)},
        "limits": {"qdrant": QDRANT_SEARCH_LIMIT, "candidates": CANDIDATE_LIMIT, "selected": RESULT_LIMIT, "prompt_tokens": MAX_PROMPT_TOKENS, "quote_chars": MAX_QUOTE_CHARS},
        "repetitions": repetitions,
        "note": "provisional capture; source references and quality scoring may be unresolved",
    }
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    results: list[dict[str, object]] = []
    for repeat in range(1, repetitions + 1):
        for case in cases.cases:
            result, trace = capture_one(case, generate)
            result["repetition"] = repeat
            (output / f"{repeat:02d}-{case.id}.json").write_text(
                json.dumps({"result": result, "trace": trace}, indent=2, ensure_ascii=False), encoding="utf-8"
            )
            results.append(result)
    (output / "report.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


def replay_run(output: Path, cases: CaseSet | None = None) -> list[dict[str, object]]:
    original = CaseSet.model_validate_json((output / "cases.json").read_text(encoding="utf-8"))
    if cases is None:
        cases = original
    original_by_id = {case.id: case for case in original.cases}
    if any(case.request != original_by_id[case.id].request or case.phase != original_by_id[case.id].phase for case in cases.cases):
        raise ValueError("replay runtime input differs from capture")
    by_id = {case.id: case for case in cases.cases}
    manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
    expected = {f"{repeat:02d}-{case.id}.json" for repeat in range(1, int(manifest["repetitions"]) + 1) for case in cases.cases}
    files = sorted(output.glob("[0-9][0-9]-TC-*.json"))
    if {file.name for file in files} != expected:
        raise ValueError("incomplete or inconsistent capture")
    results: list[dict[str, object]] = []
    for file in files:
        saved = json.loads(file.read_text(encoding="utf-8"))
        stored = saved["result"]
        response = PlanResponse.model_validate(stored["response"]) if stored["response"] is not None else None
        result = _result(by_id[stored["case_id"]], response, stored["error"], saved["trace"])
        result["repetition"] = stored["repetition"]
        results.append(result)
    return results
