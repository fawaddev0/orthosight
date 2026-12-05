"""Extract reviewed patient exercises and optionally add them to physio_v3.

Default is read-only preview. --ingest adds deterministic new points only; an
existing point ID aborts the run, preventing accidental overwrite.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import re
import uuid
from pathlib import Path

import pymupdf
from pydantic import BaseModel
from qdrant_client import QdrantClient, models

from rag.embedding_generator import CloudflareEmbeddingModel

BOOK = 'AAOS Shoulder Conditioning 2026'
UCSF_BOOK = 'UCSF Adhesive Capsulitis'
UCSF_WARNING = 'Do not perform exercises that increase your pain during or after the exercise.'
COLLECTION = 'physio_v3'
SUPERVISION = ('This is a general conditioning program that provides a wide range of exercises. '
               'To ensure that the program is safe and effective for you, it should be performed '
               'under your doctor’s supervision. Talk to your doctor or physical therapist about '
               'which exercises will best help you meet your rehabilitation goals.')
PAIN_WARNING = ('You should not feel pain during an exercise. Talk to your doctor or physical '
                'therapist if you have any pain while exercising.')
HEADING = re.compile(r'^(\d{1,2})\.\s+(.+?)_+\s*$')


class ExerciseSection(BaseModel):
    number: int
    name: str
    pdf_page: int
    text: str


def normalize(text: str) -> str:
    text = re.sub(r'-\s*\n\s*(?=[a-z])', '', text)
    text = re.sub(r'[\x00-\x08\x0b-\x1f]', '', text)
    return ' '.join(text.split())


def build_sections(path: Path) -> list[ExerciseSection]:
    sections: list[ExerciseSection] = []
    with pymupdf.open(path) as doc:
        if len(doc) != 11:
            raise ValueError('Unexpected source page count; inspect PDF before ingestion')
        for index in range(1, len(doc)):
            blocks = doc[index].get_text('blocks')
            headings: list[tuple[float, int, str]] = []
            for block in blocks:
                value = str(block[4]).strip().split('\n')[0]
                match = HEADING.match(value)
                if match:
                    headings.append((float(block[1]), int(match.group(1)), match.group(2).strip(' _')))
            headings.sort()
            if not headings:
                raise ValueError(f'No exercise heading on PDF page {index + 1}')
            for pos, (top, number, name) in enumerate(headings):
                bottom = headings[pos + 1][0] if pos + 1 < len(headings) else 735.0
                blocks_in = [b for b in blocks if top < float(b[1]) < bottom and float(b[0]) < 350]
                direction = next((float(b[1]) for b in blocks_in if str(b[4]).strip().startswith('Step-by-step directions')), None)
                if direction is None:
                    raise ValueError(f'Missing directions for exercise {number}')
                sidebar = sorted((b for b in blocks_in if float(b[1]) < direction and float(b[0]) < 112), key=lambda b: float(b[1]))
                details = sorted((b for b in blocks_in if float(b[1]) < direction and float(b[0]) >= 112), key=lambda b: float(b[1]))
                steps = sorted((b for b in blocks_in if float(b[1]) >= direction), key=lambda b: (float(b[1]), float(b[0])))
                fragments = [re.sub(r'\b(?:Start|Finish)\b', '', normalize(str(b[4]))).strip() for b in [*sidebar, *details, *steps]]
                if not any('Repetitions' in s for s in fragments) or not any('Days per week' in s for s in fragments) or not any('Tip' in s for s in fragments):
                    raise ValueError(f'Incomplete sidebar or tip for exercise {number}')
                text = '\n'.join([f'{number}. {name}', *fragments])
                if len(text.split()) * 1.35 >= 400:
                    raise ValueError(f'Exercise {number} exceeds estimated token budget')
                sections.append(ExerciseSection(number=number, name=name, pdf_page=index + 1, text=text))
    if [x.number for x in sections] != list(range(1, 19)):
        raise ValueError('Exercise numbering is incomplete or duplicated')
    return sections



def build_ucsf_sections(path: Path) -> list[ExerciseSection]:
    names = [
        ['Passive Forward Flexion', 'Passive Abduction', 'Passive External Rotation'],
        ['Forward Wall Climbers', 'Side Wall Climbers', 'Isometric: Flexion / Extension', 'Isometric: ABduction / ADduction'],
        ['Scapular Retraction (Shoulder Blade Squeezes)', 'Scapular Elevation (Shoulder Shrugs)', 'External Rotation', 'Internal Rotation'],
    ]
    sections: list[ExerciseSection] = []
    with pymupdf.open(path) as doc:
        if len(doc) != 3 or UCSF_WARNING not in doc[2].get_text():
            raise ValueError('Unexpected UCSF document or missing pain precaution')
        for page_index, expected in enumerate(names):
            blocks = doc[page_index].get_text('blocks')
            heading_blocks = [next(b for b in blocks if normalize(str(b[4])) == name) for name in expected]
            for index, (name, heading) in enumerate(zip(expected, heading_blocks, strict=True)):
                top = float(heading[1]) - 6
                bottom = float(heading_blocks[index + 1][1]) - 6 if index + 1 < len(expected) else (672 if page_index == 2 else 745)
                content = sorted((b for b in blocks if float(b[0]) > 300 and top <= float(b[1]) < bottom and b != heading), key=lambda b: (float(b[1]), float(b[0])))
                body = '\n'.join(normalize(str(b[4])).replace('Coak:', 'Goal:') for b in content if normalize(str(b[4])))
                if 'Frequency:' not in body or 'Goal:' not in body:
                    raise ValueError(f'Incomplete UCSF exercise: {name}')
                text = f'{name}\n{body}\nPrecaution (UCSF, page 3): {UCSF_WARNING}'
                if len(text.split()) * 1.35 >= 400:
                    raise ValueError(f'Exercise exceeds estimated token budget: {name}')
                sections.append(ExerciseSection(number=len(sections) + 1, name=name, pdf_page=page_index + 1, text=text))
    return sections

def point_id(digest: str, number: int) -> str:
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f'orthosight:aaos-shoulder:{digest}:{number}'))


def ingest(path: Path, *, refresh: bool = False) -> int:
    is_ucsf = path.name == 'Adhesive Capsulitis Protocol.pdf'
    sections = build_ucsf_sections(path) if is_ucsf else build_sections(path)
    book = UCSF_BOOK if is_ucsf else BOOK
    subject = 'Adhesive capsulitis' if is_ucsf else 'Rotator cuff and shoulder conditioning'
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    ids = [point_id(digest, section.number) for section in sections]
    client = QdrantClient(url=os.environ['QDRANT_URL'], api_key=os.environ.get('QDRANT_API_KEY'), timeout=30)
    params = client.get_collection(COLLECTION).config.params.vectors
    if not isinstance(params, models.VectorParams) or params.size != 384 or params.distance != models.Distance.COSINE:
        raise ValueError('Target collection has incompatible vector configuration')
    existing = client.retrieve(COLLECTION, ids=ids, with_payload=True, with_vectors=False)
    if existing and not refresh:
        raise ValueError('One or more exercise IDs already exist; refusing overwrite')
    if existing and any((point.payload or {}).get('source_sha256') != digest or (point.payload or {}).get('book') != book for point in existing):
        raise ValueError('Existing point does not belong to this source; refusing overwrite')
    model = CloudflareEmbeddingModel()
    vectors = model.encode([f'{subject} > {s.name}\n{s.text}' for s in sections], normalize_embeddings=True)
    points = []
    for section, pid, vector in zip(sections, ids, vectors, strict=True):
        parent_id = f'{book}|pdf-p{section.pdf_page}|exercise-{section.number}|{digest[:12]}'
        payload = {'text': section.text, 'parent_text': section.text, 'parent_id': parent_id, 'child_idx': 0, 'section_path': f'{subject} > {section.name}' + (f' ({"band" if section.number in (8, 9) else "side-lying weight"})' if not is_ucsf and section.number in (8, 9, 17, 18) else ''), 'book': book, 'pdf_page': section.pdf_page, 'page_start': section.pdf_page, 'page_end': 3 if is_ucsf else section.pdf_page, 'body_part': 'shoulder', 'category': 'rehab_exercise', 'has_exercise': True, 'source_file': path.name, 'source_sha256': digest, 'exercise_name': section.name, 'exercise_number': section.number, 'condition': subject}
        points.append(models.PointStruct(id=pid, vector=vector.tolist(), payload=payload))
    client.upsert(COLLECTION, points=points, wait=True)
    confirmed = client.retrieve(COLLECTION, ids=ids, with_payload=False, with_vectors=False)
    if len(confirmed) != len(points):
        raise RuntimeError('Upsert verification did not find all new points')
    return len(points)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('pdf', type=Path)
    parser.add_argument('--ingest', action='store_true')
    parser.add_argument('--refresh', action='store_true', help='Refresh matching source points only')
    args = parser.parse_args()
    if args.ingest:
        print(f'Added {ingest(args.pdf, refresh=args.refresh)} new points to {COLLECTION}')
    else:
        for section in (build_ucsf_sections(args.pdf) if args.pdf.name == 'Adhesive Capsulitis Protocol.pdf' else build_sections(args.pdf)):
            print(f'\n--- Exercise {section.number}: PDF page {section.pdf_page}; {len(section.text.split()) * 1.35:.0f} estimated tokens ---\n{section.text}')


if __name__ == '__main__':
    main()
