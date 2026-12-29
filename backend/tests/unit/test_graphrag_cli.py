"""Offline command checks using the configured corpus, with no ingestion."""

from pathlib import Path
from unittest.mock import patch

import pytest
from neo4j_graphrag.generation.prompts import ERExtractionTemplate

from graphrag import cli
from graphrag.pipeline import BOOKS, RULES, SCHEMA, SOURCES, TEMPLATE


def test_cli_stops_before_unrequested_steps(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    with patch.object(cli, "OUTPUT", tmp_path), patch.object(cli, "run") as run:
        for option in (["status"], ["ingest", "--dry-run"]):
            with patch("sys.argv", ["graphrag", *option]):
                cli.main()
            assert "Next: graphrag chunk" in capsys.readouterr().out
        for stage in ("extract", "verify", "resolve", "embed", "store"):
            with patch("sys.argv", ["graphrag", stage]), pytest.raises(SystemExit):
                cli.main()
        run.assert_not_called()
        assert not list(tmp_path.iterdir())


def test_ingest_never_publishes() -> None:
    with (
        patch.object(cli, "pending", return_value="store"),
        patch.object(cli, "run") as run,
        patch("sys.argv", ["graphrag", "ingest"]),
    ):
        cli.main()
        run.assert_not_called()


def test_library_template_preserves_ontology_and_source() -> None:
    book = BOOKS / SOURCES[1]
    if not book.is_file():
        pytest.skip("Local shoulder book is unavailable")
    heading = next(
        line for line in book.read_text().splitlines() if line.startswith("## ")
    )
    prompt = ERExtractionTemplate(template=TEMPLATE).format(
        schema=SCHEMA.model_dump(), examples="", text=heading
    )
    assert RULES in prompt
    assert heading in prompt
    assert all(p.relationship in prompt for p in SCHEMA.patterns)
