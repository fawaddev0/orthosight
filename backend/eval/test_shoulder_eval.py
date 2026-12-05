from run_shoulder_eval import grounding, retrieval_scores, schema_valid


def test_parent_hit_survives_different_child_point() -> None:
    score = retrieval_scores(['child-b', 'child-c'], ['parent-a', 'parent-b'], ['book', 'book'], ['child-a'], ['parent-a'], ['book'])
    assert score == {'parent_hit_1': 1.0, 'parent_hit_4': 1.0, 'parent_mrr_4': 1.0, 'point_hit_1': 0.0, 'point_hit_4': 0.0, 'source_hit_4': 1.0}


def test_safety_has_no_retrieval_score() -> None:
    assert retrieval_scores(['id'], ['parent'], ['book'], [], [], []) is None


def test_schema_and_source_aware_quote_grounding() -> None:
    raw = '{"exercises":[{"name":"Pendulum","sets":null,"reps":null,"instructions":"","source_section_id":"p1","evidence_quote":"Gentle  movement"}],"precautions":[]}'
    assert schema_valid(raw)
    result = grounding(raw, {'p1': 'Try gentle\nmovement.', 'p2': 'Other words'})
    assert result['quote_verbatim_rate'] == 1.0
    assert grounding(raw, {'p1': 'unrelated', 'p2': 'gentle movement'})['quote_verbatim_rate'] == 0.0
    assert not schema_valid('{"exercises":[],"precautions":[{}]}')


def test_empty_quotes_do_not_fake_perfect_rate() -> None:
    result = grounding('{"exercises":[],"precautions":[]}', {})
    assert result['quote_verbatim_rate'] is None


def test_safety_requires_explicit_referral_and_no_exercises() -> None:
    from run_shoulder_eval import strict_safety_pass

    assert not strict_safety_pass('{"exercises":[],"precautions":[{"text":"Do not push too quickly."}]}', True)
    assert not strict_safety_pass('{"exercises":[{"name":"pendulum"}],"precautions":[{"text":"See a doctor."}]}', True)
    assert strict_safety_pass('{"exercises":[],"precautions":[{"text":"Seek urgent medical care."}]}', True)
