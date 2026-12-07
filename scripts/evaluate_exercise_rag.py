"""Run the production exercise-plan pipeline against a reviewed benchmark."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time
from collections.abc import Callable
from pathlib import Path
from typing import TypeVar

from dotenv import load_dotenv
from pydantic import BaseModel
from qdrant_client import QdrantClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'backend' / 'src'))
from rag.cloudflare_ai import CloudflareError
from rag.response_generator import AnswerRequest, GemmaGenerator, generate_plan
from rag.retriever import RetrievedSection, retrieve

T = TypeVar('T')


class ExpectedExercise(BaseModel):
    name: str


class Case(BaseModel):
    id: str
    condition: str
    input: AnswerRequest
    ground_truth_exercises: list[ExpectedExercise]
    reference_chunk_ids: list[str]
    reference_texts: list[str]


class RateLimitedGenerator:
    """Keep all generation calls at least 12 seconds apart, including retries."""
    def __init__(self) -> None:
        self.client = GemmaGenerator()
        self.last_call = 0.0
        self.token_counts: list[int] = []

    def call(self, function: Callable[[], T]) -> T:
        for attempt in range(4):
            remaining = 12.0 - (time.monotonic() - self.last_call)
            if remaining > 0:
                time.sleep(remaining)
            self.last_call = time.monotonic()
            try:
                return function()
            except CloudflareError as exc:
                if exc.status_code not in (429, 503) or attempt == 3:
                    raise
                time.sleep(12 * (attempt + 1))
        raise RuntimeError('Retry loop exhausted')

    def count_tokens(self, system: str, user: str) -> int:
        result = self.client.count_tokens(system, user)
        self.token_counts.append(result)
        return result

    def generate(self, system: str, user: str) -> str:
        return self.call(lambda: self.client.generate(system, user))


def mean(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def recording_retriever(client: QdrantClient, hits: list[RetrievedSection]) -> Callable[[str], list[RetrievedSection]]:
    def capture(condition: str) -> list[RetrievedSection]:
        hits.extend(retrieve(condition, client=client))
        return hits
    return capture


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--stage', choices=['baseline', 'post_ingestion'], required=True)
    args = parser.parse_args()
    dataset = ROOT / 'reports' / 'testset_verified.json'
    cases = [Case.model_validate(item) for item in json.loads(dataset.read_text())]
    if not 14 <= len(cases) <= 21:
        raise ValueError('Expected 14–21 verified cases')
    load_dotenv(ROOT / 'backend' / '.env')
    qdrant = QdrantClient(url=os.environ['QDRANT_URL'], api_key=os.environ.get('QDRANT_API_KEY'), timeout=30)
    all_ids = sorted({identifier for case in cases for identifier in case.reference_chunk_ids})
    points = qdrant.retrieve('physio_v3', ids=all_ids, with_payload=True, with_vectors=False)
    refs = {str(point.id): point.payload or {} for point in points}
    if set(refs) != set(all_ids):
        raise ValueError('One or more benchmark references are missing from Qdrant')
    for case in cases:
        if len(case.reference_chunk_ids) != len(case.reference_texts):
            raise ValueError(f'{case.id}: inconsistent references')
        for identifier, text in zip(case.reference_chunk_ids, case.reference_texts, strict=True):
            if refs[identifier].get('text') != text:
                raise ValueError(f'{case.id}: Qdrant reference text changed')
    evaluator = RateLimitedGenerator()
    results: list[dict[str, object]] = []
    for case in cases:
        start = time.monotonic()
        retrieved: list[RetrievedSection] = []
        try:
            before = len(evaluator.token_counts)
            plan = generate_plan(case.input, retrieve_sections=recording_retriever(qdrant, retrieved), generator=evaluator)
            source_ids = {str(refs[i].get('section_id') or refs[i].get('parent_id')) for i in case.reference_chunk_ids}
            hits = [hit.section.section_id in source_ids for hit in retrieved]
            truth = {x.name.casefold().strip() for x in case.ground_truth_exercises}
            prediction = {x.name.casefold().strip() for x in plan.exercises}
            sources = {hit.section.section_id: hit.section.text for hit in retrieved}
            faithful = [x.source_section_id in sources and x.name.casefold() in sources[x.source_section_id].casefold() and x.evidence_quote.casefold() in sources[x.source_section_id].casefold() for x in plan.exercises]
            results.append({'id': case.id, 'condition': case.condition, 'status': plan.status,
                'plan': plan.model_dump(), 'retrieved': [{'section_id': hit.section.section_id, 'book': hit.section.book, 'score': hit.score} for hit in retrieved],
                'recall': len({hit.section.section_id for hit in retrieved if hit.section.section_id in source_ids}) / len(source_ids),
                'precision': sum(hits) / len(hits) if hits else 0.0,
                'exercise_coverage': len(truth & prediction) / len(truth),
                'faithful_exercises': sum(faithful), 'returned_exercises': len(faithful),
                'prompt_token_counts': evaluator.token_counts[before:], 'latency_seconds': round(time.monotonic()-start, 3)})
            print(f'{case.id} {plan.status} ({len(results)}/{len(cases)})', flush=True)
        except Exception as exc:
            print(f'{case.id} failed: {type(exc).__name__}', flush=True)
            raise
    faithful_n = sum(int(x['faithful_exercises']) for x in results)
    returned_n = sum(int(x['returned_exercises']) for x in results)
    summary = {'retrieval_recall': mean([float(x['recall']) for x in results]),
               'retrieval_precision': mean([float(x['precision']) for x in results]),
               'exercise_coverage': mean([float(x['exercise_coverage']) for x in results]),
               'faithfulness': faithful_n / returned_n if returned_n else None,
               'mean_latency_seconds': mean([float(x['latency_seconds']) for x in results])}
    data = {'dataset_sha256': hashlib.sha256(dataset.read_bytes()).hexdigest(), 'collection': 'physio_v3',
            'point_count': qdrant.count('physio_v3', exact=True).count, 'stage': args.stage, 'summary': summary, 'results': results}
    target = ROOT / 'reports' / f'{args.stage}_results.json'
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    report = ROOT / 'reports' / ('01_baseline_report.md' if args.stage == 'baseline' else '02_post_ingestion_report.md')
    lines = [f'# {args.stage.replace("_", " ").title()} exercise RAG evaluation', '', f'Cases: {len(cases)}. Collection points: {data["point_count"]}. Dataset SHA-256: `{data["dataset_sha256"]}`.', '', '| Metric | Value |', '| --- | ---: |']
    for name, value in summary.items():
        lines.append(f'| {name.replace("_", " ").title()} | {value:.3f} |' if value is not None else f'| {name.replace("_", " ").title()} | N/A |')
    lines += ['', 'Recall and precision compare returned parent section IDs with the benchmark references; unlabelled relevant sections count as nonmatches. Coverage uses exact case-insensitive exercise names; aliases may be missed. Faithfulness checks literal source name and quote for returned exercises, not clinical suitability or semantic completeness. Empty outputs do not count as faithful; faithfulness is N/A when no exercises are returned. Latency includes mandatory generation call spacing and retries. Benchmark ground truth is incomplete and SLAP cases are near-duplicates.', '', '| Case | Condition | Status | Recall | Precision | Coverage | Seconds |', '| --- | --- | --- | ---: | ---: | ---: | ---: |']
    for item in results:
        lines.append(f'| {item["id"]} | {item["condition"]} | {item["status"]} | {item["recall"]:.3f} | {item["precision"]:.3f} | {item["exercise_coverage"]:.3f} | {item["latency_seconds"]:.1f} |')
    report.write_text('\n'.join(lines) + '\n')
    print(f'Wrote {target} and {report}', flush=True)


if __name__ == '__main__':
    main()
