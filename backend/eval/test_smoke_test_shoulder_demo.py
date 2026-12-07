from smoke_test_shoulder_demo import describe_dropout


def test_reports_invalid_generation_output() -> None:
    assert describe_dropout([{'event': 'rag_plan_completed', 'reason': 'invalid_generation_output'}], None) == 'Cloudflare Gemma response failed production JSON/schema validation.'


def test_reports_no_evidence_after_production_filtering() -> None:
    assert describe_dropout([{'event': 'rag_plan_completed', 'reason': 'no_conservative_evidence_sections'}, {'event': 'rag_qdrant_candidates_fetched', 'point_count': 48}, {'event': 'rag_evidence_selected', 'retrieved_section_count': 12, 'conservative_section_count': 0}], None) == 'Safety/condition filtering removed all 12 retrieved sections (48 Qdrant candidates).'


def test_distinguishes_empty_generation_from_rejection() -> None:
    assert describe_dropout([{'event': 'rag_plan_completed', 'reason': 'no_source_verified_exercises', 'proposal_count': 0, 'rejection_reasons': {}}], None) == 'Cloudflare Gemma returned zero exercise proposals.'
    assert 'quote_not_in_source' in describe_dropout([{'event': 'rag_plan_completed', 'reason': 'no_source_verified_exercises', 'proposal_count': 1, 'rejection_reasons': {'quote_not_in_source': 1}}], None)
