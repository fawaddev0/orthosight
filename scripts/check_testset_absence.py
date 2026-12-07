"""Collect vector and keyword retrieval evidence for unanswerable candidates.

Results require human review; a search result alone does not prove absence.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'backend' / 'src'))
from dotenv import load_dotenv
from pydantic import BaseModel
from qdrant_client import QdrantClient
from rag.cloudflare_ai import create_embeddings
from rag.embedding_generator import BGE_QUERY_PREFIX


class Candidate(BaseModel):
    id: str
    query_type: str
    question: str


TERMS = {
    'Q041': ['empty can', 'supraspinatus'],
    'Q042': ['external rotation', 'lag'],
    'Q043': ['cross body', 'acromioclavicular'],
    'Q044': ['speed', 'bicipital'],
    'Q045': ['yergason', 'biceps'],
    'Q046': ['active compression', 'SLAP'],
    'Q047': ['crank', 'SLAP'],
    'Q048': ['apprehension', 'instability'],
    'Q049': ['sulcus', 'instability'],
    'Q050': ['external rotation', 'capsulitis'],
}


def main() -> None:
    load_dotenv(ROOT / 'backend' / '.env')
    rows = [Candidate.model_validate(row) for row in json.loads((ROOT / 'reports' / 'testset_repaired_draft.json').read_text())]
    rows = [row for row in rows if row.query_type == 'unanswerable']
    if {row.id for row in rows} != set(TERMS):
        raise ValueError('Unanswerable rows do not match search terms')
    vectors = create_embeddings([BGE_QUERY_PREFIX + row.question for row in rows])
    if len(vectors) != len(rows):
        raise ValueError('Unexpected embedding count')
    client = QdrantClient(url=os.environ['QDRANT_URL'], api_key=os.environ.get('QDRANT_API_KEY'), timeout=60)
    corpus = []
    offset = None
    while True:
        points, offset = client.scroll('physio_v3', offset=offset, limit=500, with_payload=True, with_vectors=False)
        corpus.extend(points)
        if offset is None:
            break
    result: list[dict[str, object]] = []
    for row, vector in zip(rows, vectors, strict=True):
        hits = client.query_points('physio_v3', query=vector, limit=20, with_payload=True).points
        keywords: dict[str, object] = {}
        for term in TERMS[row.id]:
            matches = [p for p in corpus if term.casefold() in str((p.payload or {}).get('text', '')).casefold()]
            keywords[term] = {'count': len(matches), 'truncated': len(matches) > 100, 'points': [{'id': str(p.id), 'payload': p.payload} for p in matches[:100]]}
        result.append({'id': row.id, 'question': row.question, 'vector_results': [{'id': str(p.id), 'score': p.score, 'payload': p.payload} for p in hits], 'keyword_results': keywords})
    output = ROOT / 'reports' / 'testset_absence_search.json'
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(f'Collected search evidence for {len(result)} rows in {output}')


if __name__ == '__main__':
    main()
