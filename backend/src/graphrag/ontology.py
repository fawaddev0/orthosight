"""Prototype ontology. Building this schema does not modify Neo4j."""

from neo4j_graphrag.components.schema import (
    GraphSchema,
    NodeType,
    PropertyType,
    RelationshipType,
    SchemaBuilder,
)

PATTERNS = (
    ("BodyRegion", "HAS_CONDITION", "Condition"),
    ("Condition", "HAS_EXERCISE", "Exercise"),
    ("Condition", "HAS_EXERCISE_GROUP", "ExerciseGroup"),
    ("Condition", "HAS_PRECAUTION", "Precaution"),
    ("ExerciseGroup", "HAS_VARIANT", "Exercise"),
    ("ExerciseGroup", "HAS_PRECAUTION", "Precaution"),
)


def _node(label: str, *fields: str) -> NodeType:
    return NodeType(
        label=label,
        properties=[
            PropertyType(name=field, type="LIST" if field == "aliases" else "STRING")
            for field in ("id", *fields)
        ],
        additional_properties=False,
    )


def build_ontology() -> GraphSchema:
    """Keep region names as data so new regions use the same schema."""
    return SchemaBuilder.create_schema_model(
        node_types=[
            _node("BodyRegion", "name"),
            _node("Condition", "name", "aliases", "description"),
            _node("ExerciseGroup", "name", "aliases"),
            _node("Exercise", "name", "aliases", "description", "instructions"),
            _node("Precaution", "description"),
        ],
        relationship_types=[
            RelationshipType(label=label)
            for label in sorted({relation for _, relation, _ in PATTERNS})
        ],
        patterns=PATTERNS,
        additional_node_types=False,
        additional_relationship_types=False,
        additional_patterns=False,
    )
