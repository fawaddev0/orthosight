"""Run read-only, synthetic Shoulder demo cases through the production RAG pipeline."""
from __future__ import annotations

import json
import logging
import os
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'src'))

from decision_tree.core import DecisionTree
from decision_tree.models import DiagnosisNode
from rag.cloudflare_ai import EMBEDDING_MODEL, RERANKER_MODEL
from rag.response_generator import (
    AnswerRequest,
    CloudflareGenerator,
    PlanResponse,
    QuestionnaireResponse,
    generate_plan,
)
from rag.retriever import CONDITION_QUERIES, RehabPhase, RetrievedSection, retrieve


@dataclass
class Trace:
    stage: str = 'initializing'
    events: list[dict[str, object]] = field(default_factory=list)
    generator_response: str | None = None


class Recorder(logging.Handler):
    def __init__(self, trace: Trace) -> None:
        super().__init__(logging.INFO)
        self.trace = trace

    def emit(self, record: logging.LogRecord) -> None:
        try:
            event = json.loads(record.getMessage())
            if isinstance(event, dict):
                self.trace.events.append(event)
        except ValueError:
            pass


class TracingGenerator:
    def __init__(self, trace: Trace) -> None:
        self.trace = trace
        self.trace.stage = 'Cloudflare Gemma client initialization'
        self.inner = CloudflareGenerator()

    def count_tokens(self, system: str, user: str) -> int:
        self.trace.stage = 'Cloudflare Gemma prompt token counting'
        return self.inner.count_tokens(system, user)

    def generate(self, system: str, user: str) -> str:
        self.trace.stage = 'Cloudflare Gemma generation'
        raw = self.inner.generate(system, user)
        self.trace.generator_response = raw
        self.trace.stage = 'production post-validation'
        return raw


def describe_dropout(events: list[dict[str, object]], error: str | None) -> str:
    if error:
        return error
    def event(name: str) -> dict[str, object]:
        return next((e for e in reversed(events) if e.get('event') == name), {})
    fetch = event('rag_qdrant_candidates_fetched')
    selected = event('rag_evidence_selected')
    finished = event('rag_plan_completed')
    reason = finished.get('reason')
    if reason == 'no_conservative_evidence_sections':
        if fetch.get('point_count') == 0:
            return 'Qdrant returned 0 book-filtered chunks.'
        return f"Safety/condition filtering removed all {selected.get('retrieved_section_count', '?')} retrieved sections ({fetch.get('point_count', '?')} Qdrant candidates)."
    if reason == 'evidence_exceeded_prompt_budget':
        return 'Prompt token budget rejected all candidate sections.'
    if reason in ('invalid_generation_output', 'invalid_gemini_output'):
        return 'Cloudflare Gemma response failed production JSON/schema validation.'
    if reason == 'no_source_verified_exercises':
        if finished.get('proposal_count') == 0:
            return 'Cloudflare Gemma returned zero exercise proposals.'
        return f"Production post-validation returned no exercises: {finished.get('proposal_count')} proposals; rejections {finished.get('rejection_reasons', {})}; duplicates {finished.get('duplicate_proposal_count', 0)}."
    return f'No verified exercises; production completion reason: {reason or "not recorded"}.'


def phase_history(condition: str, phase: RehabPhase | None) -> str:
    symptom = 'gradual shoulder stiffness and difficulty reaching overhead' if condition == '4810' else 'shoulder pain with reaching and light lifting'
    stage = {'protection': 'Symptoms are irritable and they are starting gentle protected movement.', 'controlled_motion': 'Symptoms are settling and they can tolerate controlled everyday movement.', 'return_to_function': 'Symptoms are improving and they are gradually returning to daily tasks.', None: 'They want a conservative home plan suitable for their current tolerance.'}[phase]
    return f'Adult with {symptom}. No recent surgery, dislocation, fever, chest pain, or acute trauma. {stage}'


def cases() -> list[AnswerRequest]:
    tree = DecisionTree()
    shoulder = tree.get_layer('4')
    diagnoses = [node for node in shoulder.nodes.values() if isinstance(node, DiagnosisNode) and node.id in CONDITION_QUERIES]
    found = {node.id for node in diagnoses}
    if found != set(CONDITION_QUERIES):
        raise ValueError(f'Configured diagnoses missing from Shoulder layer 4: {set(CONDITION_QUERIES) - found}')
    phases: tuple[RehabPhase | None, ...] = (None,)
    return [AnswerRequest(diagnosis=node, rehab_phase=phase, patient_history=phase_history(node.id, phase), questionnaire=[QuestionnaireResponse(question_id='symptoms', question='How are symptoms affecting daily activity?', answer='Reaching and dressing are mildly difficult; symptoms are manageable.')]) for node in diagnoses for phase in phases]


def run_one(request: AnswerRequest) -> tuple[PlanResponse | None, Trace, float, str | None]:
    trace = Trace()
    recorder = Recorder(trace)
    loggers = [logging.getLogger('rag.retriever'), logging.getLogger('rag.response_generator')]
    old_levels = [logger.level for logger in loggers]
    for logger in loggers:
        logger.addHandler(recorder)
        logger.setLevel(logging.INFO)
    start = time.monotonic()
    response: PlanResponse | None = None
    error: str | None = None
    try:
        generator = TracingGenerator(trace)
        def retrieve_traced(condition_id: str) -> list[RetrievedSection]:
            trace.stage = 'production retrieval: query embedding, Qdrant or reranking'
            return retrieve(condition_id, rehab_phase=request.rehab_phase)
        response = generate_plan(request, retrieve_sections=retrieve_traced, generator=generator)
    except Exception as exc:  # noqa: BLE001 - report per-case service and validation errors
        detail = str(exc)
        for key in ('QDRANT_API_KEY', 'CLOUDFLARE_WORKER_AI_TOKEN', 'GEMINI_API_KEY'):
            value = os.environ.get(key)
            if value:
                detail = detail.replace(value, '[redacted]')
        names = {event.get('event') for event in trace.events}
        if trace.stage.startswith('production retrieval'):
            if 'rag_qdrant_candidates_fetched' in names:
                trace.stage = 'Cloudflare reranking'
            elif 'rag_retrieval_started' in names:
                trace.stage = 'Qdrant retrieval'
            else:
                trace.stage = 'query embedding or Qdrant client setup'
        error = f'{trace.stage}: {type(exc).__name__}: {detail[:300]}'
    finally:
        for logger, old in zip(loggers, old_levels, strict=True):
            logger.removeHandler(recorder)
            logger.setLevel(old)
    return response, trace, round((time.monotonic() - start) * 1000, 2), error


def clean(text: str) -> str:
    return text.replace('|', '\\|').replace('\n', ' ')


def page(book: str, start: int, end: int) -> str:
    return f'{book}, p. {start}' if start == end else f'{book}, pp. {start}–{end}'


def report(results: list[tuple[AnswerRequest, PlanResponse | None, Trace, float, str | None]]) -> str:
    lines = ['# Shoulder demo check', '', '## Production inputs', '', '- The Shoulder tree contains the following diagnoses supported by the exercise-plan endpoint:']
    seen: set[str] = set()
    for req, _, _, _, _ in results:
        if req.diagnosis.id not in seen:
            seen.add(req.diagnosis.id)
            lines.append(f'  - `{req.diagnosis.id}` — {req.diagnosis.title} ({req.diagnosis.clinical_name}).')
    lines += ['', '- Accepted `rehab_phase` values: `protection`, `controlled_motion`, `return_to_function`; omission (`null`) is also accepted and uses the unphased retrieval query.', '- Each case uses the actual Shoulder tree diagnosis, a synthetic non-surgical patient history, and a questionnaire response. Results are one live run, not clinical validation; exercise availability may vary.', f'- Calls use production query construction, book filter, Qdrant candidate retrieval, deduplication, `{RERANKER_MODEL}` reranking, safety filtering, prompt selection, Cloudflare Gemma generation, and source post-validation. Embedding: `{EMBEDDING_MODEL}`. Source pages below are the indexed page metadata.', '', '## Demo summary', '', '| Condition | Phase | Status | Exercise Count | Exercise Names | Source Book & Page | Total Latency (ms) |', '| --- | --- | --- | ---: | --- | --- | ---: |']
    for req, response, _, latency, error in results:
        status = 'ERROR' if error else ('OK - EXERCISES' if response and response.exercises else 'EMPTY / NOT AVAILABLE')
        exercises = response.exercises if response else []
        names = ', '.join(clean(x.name) for x in exercises) or '—'
        sources = ', '.join(dict.fromkeys(clean(page(x.source_book, x.source_page_start, x.source_page_end)) for x in exercises)) or '—'
        lines.append(f'| {clean(req.diagnosis.title)} (`{req.diagnosis.id}`) | `{req.rehab_phase or "omitted"}` | {status} | {len(exercises)} | {names} | {sources} | {latency:.2f} |')
    lines += ['', '## Available examples', '']
    found = False
    for req, response, _, _, error in results:
        if error or not response or not response.exercises:
            continue
        found = True
        x = response.exercises[0]
        lines += [f'### {req.diagnosis.title} — {req.rehab_phase or "omitted"}', '', f'- Exercise: **{x.name}**', f'- Source: {page(x.source_book, x.source_page_start, x.source_page_end)}; section `{x.source_section_id}`.', f'- Exact quote: “{x.evidence_quote}”', '- Precautions:']
        if response.precautions:
            lines.extend(f'  - {p.text} ({page(p.source_book, p.source_page_start, p.source_page_end)}; quote: “{p.evidence_quote}”)' for p in response.precautions)
        else:
            lines.append('  - None returned by production validation.')
        lines.append('')
    if not found:
        lines += ['No cases returned verified exercises.', '']
    lines += ['## Empty or error cases', '']
    failures = [(req, trace, error) for req, response, trace, _, error in results if error or not response or not response.exercises]
    if failures:
        for req, trace, error in failures:
            lines.append(f'- **{req.diagnosis.id} / {req.rehab_phase or "omitted"}:** {describe_dropout(trace.events, error)}')
    else:
        lines.append('None.')
    return '\n'.join(lines) + '\n'


def main() -> int:
    print('Condition | Exercise Names | Source/Page | Status | Latency', flush=True)
    failures = False
    for request in cases():
        response, _, elapsed, error = run_one(request)
        exercises = response.exercises if response else []
        names = ', '.join(x.name for x in exercises) or '—'
        sources = ', '.join(dict.fromkeys(page(x.source_book, x.source_page_start, x.source_page_end) for x in exercises)) or '—'
        status = f'ERROR: {error}' if error else (response.status if response else 'unknown')
        print(f'{request.diagnosis.title} ({request.diagnosis.id}) | {names} | {sources} | {status} | {elapsed:.2f} ms', flush=True)
        failures = failures or bool(error) or not bool(exercises)
    return int(failures)


if __name__ == '__main__':
    raise SystemExit(main())
