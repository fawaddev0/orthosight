from unittest.mock import patch

from graphrag import check
from graphrag.ontology import build_ontology


def test_allowed_node_properties() -> None:
    schema = build_ontology()
    assert not schema.additional_node_types
    assert all(not node.additional_properties for node in schema.node_types)
    assert {
        node.label: {p.name for p in node.properties} for node in schema.node_types
    } == {
        "BodyRegion": {"id", "name"},
        "Condition": {"id", "name", "aliases", "description"},
        "ExerciseGroup": {"id", "name", "aliases"},
        "Exercise": {"id", "name", "aliases", "description", "instructions"},
        "Precaution": {"id", "description"},
    }
    for node in schema.node_types:
        for prop in node.properties:
            assert prop.type == ("LIST" if prop.name == "aliases" else "STRING")


def test_only_approved_connections() -> None:
    schema = build_ontology()
    assert not schema.additional_relationship_types
    assert not schema.additional_patterns
    expected = {
        ("BodyRegion", "HAS_CONDITION", "Condition"),
        ("Condition", "HAS_EXERCISE", "Exercise"),
        ("Condition", "HAS_EXERCISE_GROUP", "ExerciseGroup"),
        ("Condition", "HAS_PRECAUTION", "Precaution"),
        ("ExerciseGroup", "HAS_VARIANT", "Exercise"),
        ("ExerciseGroup", "HAS_PRECAUTION", "Precaution"),
    }
    assert {(p.source, p.relationship, p.target) for p in schema.patterns} == expected
    assert {r.label for r in schema.relationship_types} == {r for _, r, _ in expected}


def test_checks_are_independent_and_redact_errors() -> None:
    with (
        patch.object(check, "load_dotenv"),
        patch.object(check, "check_neo4j", side_effect=RuntimeError("private")),
        patch.object(check, "check_openai") as openai,
        patch("builtins.print") as output,
    ):
        assert check.main() == 1
        openai.assert_called_once_with()
        assert "private" not in str(output.call_args_list)
