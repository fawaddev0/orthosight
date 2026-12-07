from pathlib import Path

from rag.shoulder_pdf_ingest import build_sections, build_ucsf_sections

PDFS = Path(__file__).resolve().parents[2] / 'data' / 'exercise_pdfs'


def test_pdf_exercises_are_complete_and_precautions_present() -> None:
    aaos = build_sections(PDFS / 'rotator-cuff-and-shoulder-conditioning-program-2026.pdf')
    ucsf = build_ucsf_sections(PDFS / 'Adhesive Capsulitis Protocol.pdf')
    assert len(aaos) == 18 and len(ucsf) == 11
    assert [s.pdf_page for s in ucsf] == [1] * 3 + [2] * 4 + [3] * 4
    assert all('Do not perform exercises that increase your pain during or after the exercise.' in s.text for s in ucsf)
    assert all('Frequency:' in s.text and 'Goal:' in s.text for s in ucsf)
    assert all('UCSF Orthopaedic Institute' not in s.text for s in ucsf)
    assert all('Start' not in s.text and 'Finish' not in s.text for s in aaos)
