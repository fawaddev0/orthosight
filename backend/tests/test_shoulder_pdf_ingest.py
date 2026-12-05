from pathlib import Path

from rag.shoulder_pdf_ingest import build_sections


def test_pdf_extraction_preserves_exercise_boundaries_and_sidebar() -> None:
    path = Path(__file__).resolve().parents[2] / 'data/exercise_pdfs/rotator-cuff-and-shoulder-conditioning-program-2026.pdf'
    sections = build_sections(path)
    assert len(sections) == 18
    first = sections[0]
    assert first.name == 'Pendulum'
    assert first.pdf_page == 2
    assert '2 sets of 10' in first.text
    assert 'Do not round your back or lock your knees.' in first.text
    assert 'Crossover Arm Stretch' not in first.text
    assert all(len(section.text.split()) * 1.35 < 400 for section in sections)
    assert all('your doctor’s supervision' not in section.text for section in sections)
