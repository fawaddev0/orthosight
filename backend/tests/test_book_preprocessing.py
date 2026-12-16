"""Docling PDF ingestion contract tests."""

from __future__ import annotations

import hashlib
from pathlib import Path
from unittest.mock import patch

import pymupdf
import pytest
from docling_core.types.doc.document import DoclingDocument
from docling_core.types.doc.labels import DocItemLabel

from rag.book_chunks import count_tokens
from rag.book_preprocessor import Config, Fragment, _anchors, _records, process_book
from rag.linked_index import read_manifests


def fragment(
    text: str, ref: str, anchor: str, path: list[str], parent: list[str], page: int = 1
) -> Fragment:
    return Fragment(
        text=text,
        path=path,
        parent_path=parent,
        anchor=anchor,
        source_ids=[ref],
        pages=[page],
    )


def test_h3_anchors_keep_repeated_heading_instances_distinct() -> None:
    document = DoclingDocument(name="test")
    document.add_heading("Book", level=1)
    document.add_heading("Therapy", level=2)
    first = document.add_heading("Exercises", level=3)
    a = document.add_text(label=DocItemLabel.TEXT, text="First section.")
    document.add_heading("Precautions", level=4)
    b = document.add_text(label=DocItemLabel.TEXT, text="First precaution.")
    second = document.add_heading("Exercises", level=3)
    c = document.add_text(label=DocItemLabel.TEXT, text="Second section.")
    anchors = _anchors(document)
    assert anchors[a.self_ref][0] == anchors[b.self_ref][0] == first.self_ref
    assert anchors[c.self_ref][0] == second.self_ref
    assert anchors[b.self_ref][2] == ["Book", "Therapy", "Exercises", "Precautions"]


def test_children_use_parent_local_hybrid_chunks_and_spans() -> None:
    path = ["Book", "Therapy", "Exercises"]
    fragments = [
        fragment(
            "Repeat this shoulder motion. " * 170, "#/texts/3", "#/texts/2", path, path
        ),
        fragment(
            "Avoid painful movement.",
            "#/texts/5",
            "#/texts/2",
            path + ["Precautions"],
            path,
            2,
        ),
        fragment("Other section.", "#/texts/7", "#/texts/6", path, path, 3),
    ]
    with patch("rag.book_preprocessor._extract", return_value=(fragments, False)):
        parents, children = _records(Path("book.pdf"), "book", "a" * 64, Config())
        repeated, repeated_children = _records(
            Path("book.pdf"), "book", "a" * 64, Config()
        )
    assert [p.model_dump() for p in parents] == [p.model_dump() for p in repeated]
    assert [c.model_dump() for c in children] == [
        c.model_dump() for c in repeated_children
    ]
    assert len(parents) == 2
    assert parents[0].id != parents[1].id
    assert parents[0].page_start == 1 and parents[0].page_end == 2
    assert all(count_tokens(c.embedding_text) <= 150 for c in children)
    by_id = {parent.id: parent for parent in parents}
    for child in children:
        assert child.span_start is not None and child.span_end is not None
        assert (
            by_id[child.parent_id].text[child.span_start : child.span_end] == child.text
        )
        assert child.source_ids
    assert any(
        c.heading_path[-1] == "Precautions" and c.page_start == 2 for c in children
    )


def test_unresolved_corruption_stops_without_full_pdf_retry() -> None:
    source = fragment("broken \ufffd text", "#/texts/1", "document", [], [])
    with patch("rag.book_preprocessor._extract", return_value=([source], True)) as extract:
        with pytest.raises(ValueError, match="corrupted"):
            _records(Path("book.pdf"), "book", "b" * 64, Config())
    assert extract.call_count == 1


def test_recovery_retries_only_damaged_page_and_keeps_other_text() -> None:
    from types import SimpleNamespace
    from unittest.mock import Mock
    from docling.datamodel.base_models import ConversionStatus
    from docling_core.types.doc.base import BoundingBox
    from docling_core.types.doc.common.reference import ProvenanceItem
    from rag.book_preprocessor import CheckingConverter

    original = DoclingDocument(name="original")
    damaged = original.add_text(label=DocItemLabel.TEXT, text="In the early phase, raise arm to \ufffd level.")
    damaged.prov = [ProvenanceItem(page_no=5, bbox=BoundingBox(l=1, t=1, r=100, b=20), charspan=(0, 21))] * 2
    intact = original.add_text(label=DocItemLabel.TEXT, text="Keep this paragraph.")
    recovered = DoclingDocument(name="retry")
    candidate = recovered.add_text(label=DocItemLabel.TEXT, text="In the early phase, raise arm to shoulder level.")
    candidate.prov = [ProvenanceItem(page_no=5, bbox=BoundingBox(l=1, t=1, r=100, b=20), charspan=(0, 28))] * 2
    result = SimpleNamespace(status=ConversionStatus.SUCCESS, errors=[], document=original)
    retry = Mock()
    retry.convert.return_value = SimpleNamespace(status=ConversionStatus.SUCCESS, errors=[], document=recovered)
    with patch("rag.book_preprocessor._load_converter", return_value=retry):
        CheckingConverter(Mock())._recover("book.pdf", result)
    assert damaged.text == "In the early phase, raise arm to shoulder level."
    assert intact.text == "Keep this paragraph."
    assert retry.convert.call_args.kwargs["page_range"] == (5, 5)


def test_recovery_preserves_ambiguous_candidates_and_warns(caplog: pytest.LogCaptureFixture) -> None:
    from types import SimpleNamespace
    from unittest.mock import Mock
    from docling.datamodel.base_models import ConversionStatus
    from docling_core.types.doc.base import BoundingBox
    from docling_core.types.doc.common.reference import ProvenanceItem
    from rag.book_preprocessor import CheckingConverter

    original = DoclingDocument(name="original")
    damaged = original.add_text(label=DocItemLabel.TEXT, text="Move \ufffd slowly.")
    provenance = ProvenanceItem(page_no=2, bbox=BoundingBox(l=1, t=1, r=100, b=20), charspan=(0, 14))
    damaged.prov = [provenance]
    recovered = DoclingDocument(name="retry")
    for text in ("Move shoulder slowly.", "Move elbow slowly."):
        recovered.add_text(label=DocItemLabel.TEXT, text=text).prov = [provenance]
    retry = Mock()
    retry.convert.return_value = SimpleNamespace(status=ConversionStatus.SUCCESS, errors=[], document=recovered)
    result = SimpleNamespace(document=original)
    with patch("rag.book_preprocessor._load_converter", return_value=retry):
        converter = CheckingConverter(Mock())
        converter._recover("book.pdf", result)
    assert damaged.text == "Move \ufffd slowly."
    assert damaged.self_ref in converter.unrecovered
    assert "page 2" in caplog.text


def test_ambiguous_phase_uses_native_page_before_ocr() -> None:
    from types import SimpleNamespace
    from unittest.mock import Mock
    from docling.datamodel.base_models import ConversionStatus
    from docling_core.types.doc.base import BoundingBox
    from docling_core.types.doc.common.reference import ProvenanceItem
    from rag.book_preprocessor import CheckingConverter

    provenance = ProvenanceItem(page_no=5, bbox=BoundingBox(l=1, t=1, r=100, b=20), charspan=(0, 20))
    original = DoclingDocument(name="original")
    damaged = original.add_heading("Phase IlI: Weeks 6 and beyond", level=3)
    damaged.prov = [provenance]
    native = DoclingDocument(name="native")
    native.add_heading("Phase III: Weeks 6 and beyond", level=3).prov = [provenance]
    converter = Mock()
    converter.convert.return_value = SimpleNamespace(status=ConversionStatus.SUCCESS, errors=[], document=native)
    with patch("rag.book_preprocessor._load_converter", return_value=converter) as loader:
        CheckingConverter(Mock())._recover("book.pdf", SimpleNamespace(document=original))
    loader.assert_called_once_with(False, False)
    assert converter.convert.call_args.kwargs["page_range"] == (5, 5)
    assert damaged.text == "Phase III: Weeks 6 and beyond"


def test_real_pdf_ingestion_keeps_source_and_provenance(tmp_path: Path) -> None:
    source = tmp_path / "book.pdf"
    with pymupdf.open() as pdf:
        page = pdf.new_page()
        page.insert_text((72, 72), "Shoulder exercises", fontsize=20)
        page.insert_text(
            (72, 120), "Move the shoulder slowly for ten repetitions.", fontsize=11
        )
        pdf.save(source)
    before = hashlib.sha256(source.read_bytes()).hexdigest()
    process_book(source, tmp_path / "out", Config(ocr=False))
    parents, children = read_manifests(tmp_path / "out")
    assert any("ten repetitions" in p.text for p in parents)
    assert all(p.source_sha256 == before and p.page_start == 1 for p in parents)
    assert all(c.source_ids and c.page_start == c.page_end == 1 for c in children)
    assert hashlib.sha256(source.read_bytes()).hexdigest() == before


def test_cli_rejects_non_pdf(tmp_path: Path) -> None:
    source = tmp_path / "book.epub"
    source.write_bytes(b"not a PDF")
    with pytest.raises(ValueError, match="Only PDF"):
        process_book(source, tmp_path / "out", Config())


def test_phase_spans_are_filtered_before_model_context() -> None:
    from rag.agentic_retrieval import Chunk, ChunkPayload, hydrate_parents
    from rag.parent_store import ParentRow

    path = ["Book", "Shoulder", "Rehabilitation Protocol"]
    source = fragment(
        "Phase II\nGentle supported motion.\nPhase V\nHeavy overhead lifting.",
        "#/texts/3",
        "#/texts/2",
        path,
        path,
    )
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        parents, children = _records(Path("book.pdf"), "book", "c" * 64, Config())
    assert len(parents) == 1
    assert "Heavy overhead lifting." in parents[0].text
    chunks = [
        Chunk(
            child.id,
            ChunkPayload(
                book=child.book,
                heading_path=child.heading_path,
                text=child.text,
                page_start=child.page_start,
                page_end=child.page_end,
                parent_id=child.parent_id,
                build_id="build",
                span_start=child.span_start,
                span_end=child.span_end,
            ),
        )
        for child in children
    ]
    row = ParentRow(
        id=parents[0].id,
        build_id="build",
        book="book",
        source_sha256="c" * 64,
        heading_path=path,
        page_start=1,
        page_end=1,
        text=parents[0].text,
    )
    result = hydrate_parents([(row.id, "build")], [row], chunks, "controlled_motion")
    assert len(result) == 1
    assert "Gentle supported motion." in result[0].text
    assert "Heavy overhead lifting." not in result[0].text
    tampered = [
        Chunk(chunk.point_id, chunk.payload.model_copy(update={"span_start": 0}))
        for chunk in chunks
    ]
    assert (
        hydrate_parents([(row.id, "build")], [row], tampered, "controlled_motion") == []
    )


def test_mock_index_stages_and_retries_new_manifests(tmp_path: Path) -> None:
    import numpy as np
    from qdrant_client import QdrantClient
    from rag.book_chunks import write_manifests
    from rag.linked_index import stage

    source = fragment("Supported shoulder motion.", "#/texts/1", "document", [], [])
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        parents, children = _records(Path("book.pdf"), "book", "d" * 64, Config())
    write_manifests(tmp_path, parents, children)

    class Store:
        def __init__(self) -> None:
            self.rows = []

        def ensure(self, rows: list) -> None:
            self.rows = rows

    class Embeddings:
        def encode(self, texts: list[str], *, normalize_embeddings: bool) -> np.ndarray:
            return np.ones((len(texts), 384), dtype=np.float32)

    store = Store()
    client = QdrantClient(":memory:")
    assert (
        stage(
            tmp_path,
            "v2",
            collection="test",
            parent_store=store,
            client=client,
            model=Embeddings(),
        )
        == 1
    )
    assert (
        stage(
            tmp_path,
            "v2",
            collection="test",
            parent_store=store,
            client=client,
            model=Embeddings(),
        )
        == 1
    )
    points, _ = client.scroll("test", with_payload=True)
    assert len(points) == 1
    assert points[0].payload is not None
    assert points[0].payload["parent_id"] == store.rows[0].id
    assert points[0].payload["span_start"] == 0
    assert client.count("test").count == 1


def test_raster_pdf_full_page_ocr(tmp_path: Path) -> None:
    from PIL import Image, ImageDraw, ImageFont

    image = Image.new("RGB", (1600, 500), "white")
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 46)
    ImageDraw.Draw(image).text(
        (80, 160), "Move the shoulder slowly ten times.", font=font, fill="black"
    )
    png = tmp_path / "scan.png"
    image.save(png)
    source = tmp_path / "scan.pdf"
    with pymupdf.open() as pdf:
        page = pdf.new_page(width=800, height=250)
        page.insert_image(page.rect, filename=str(png))
        pdf.save(source)
    process_book(source, tmp_path / "out", Config(force_ocr=True))
    parents, _ = read_manifests(tmp_path / "out")
    assert "shoulder slowly" in " ".join(parent.text for parent in parents).casefold()


def test_mixed_pdf_ocr_targets_scanned_page(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    from PIL import Image, ImageDraw, ImageFont
    from docling.models.stages.ocr.rapid_ocr_model import RapidOcrModel

    image = Image.new("RGB", (1600, 500), "white")
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 46)
    ImageDraw.Draw(image).text((80, 160), "Move the shoulder slowly ten times.", font=font, fill="black")
    png = tmp_path / "scan.png"
    image.save(png)
    source = tmp_path / "mixed.pdf"
    with pymupdf.open() as pdf:
        pdf.new_page(width=800, height=250).insert_text((72, 72), "Keep this readable native text.")
        pdf.new_page(width=800, height=250).insert_image(pymupdf.Rect(0, 0, 800, 250), filename=str(png))
        pdf.save(source)
    selected: list[int] = []
    original = RapidOcrModel.get_ocr_rects

    def observe(self: RapidOcrModel, page: object) -> object:
        rectangles = original(self, page)
        if rectangles:
            selected.append(page.page_no)
        return rectangles

    monkeypatch.setattr(RapidOcrModel, "get_ocr_rects", observe)
    process_book(source, tmp_path / "out", Config())
    parents, _ = read_manifests(tmp_path / "out")
    assert selected == [2]
    assert "Keep this readable native text." in " ".join(parent.text for parent in parents)
    assert any(parent.page_start == 2 and "shoulder slowly" in parent.text.casefold() for parent in parents)


def test_real_pdf_keeps_precaution_and_table_association(tmp_path: Path) -> None:
    source = tmp_path / "table.pdf"
    with pymupdf.open() as pdf:
        page = pdf.new_page()
        page.insert_text(
            (70, 90), "Main paragraph for the clinical source.", fontsize=11
        )
        page.draw_rect((62, 174, 480, 292))
        page.insert_text(
            (78, 215),
            "BOXED PRECAUTION MARKER appears inside this rectangle.",
            fontsize=11,
        )
        for x in (70, 250, 420):
            page.draw_line((x, 365), (x, 438))
        for y in (365, 390, 414, 438):
            page.draw_line((70, y), (420, y))
        for index, row in enumerate(
            [("Plan", "Dose"), ("TABLE ROW MARKER", "11"), ("Other", "12")]
        ):
            page.insert_text((80, 382 + index * 24), row[0], fontsize=10)
            page.insert_text((260, 382 + index * 24), row[1], fontsize=10)
        pdf.save(source)
    process_book(source, tmp_path / "out", Config(ocr=False))
    parents, children = read_manifests(tmp_path / "out")
    for records in (parents, children):
        text = " ".join(item.text for item in records)
        assert "BOXED PRECAUTION MARKER" in text
        assert "TABLE ROW MARKER" in text
        assert "Dose = 11" in text


def test_failed_conversion_is_rejected() -> None:
    from unittest.mock import Mock
    from docling.datamodel.base_models import ConversionStatus
    from rag.book_preprocessor import CheckingConverter

    converter = Mock()
    converter.convert.return_value.status = ConversionStatus.PARTIAL_SUCCESS
    converter.convert.return_value.errors = []
    with pytest.raises(ValueError, match="incomplete"):
        CheckingConverter(converter).convert("book.pdf")


def test_directory_cli_processes_only_pdfs_in_sorted_order(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import sys
    from rag.book_preprocessor import main

    (tmp_path / "b.PDF").write_bytes(b"b")
    (tmp_path / "a.pdf").write_bytes(b"a")
    (tmp_path / "ignore.epub").write_bytes(b"epub")
    monkeypatch.setattr(sys, "argv", ["book_preprocessor", str(tmp_path)])
    with patch("rag.book_preprocessor.process_book") as process:
        assert main() == 0
    assert [call.args[0].name for call in process.call_args_list] == ["a.pdf", "b.PDF"]


def test_partial_index_retry_and_invalid_span_preflight(tmp_path: Path) -> None:
    import numpy as np
    from qdrant_client import QdrantClient
    from rag.book_chunks import write_manifests
    from rag.linked_index import stage

    source = fragment(
        "The shoulder moves slowly. " * 1500, "#/texts/1", "document", [], []
    )
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        parents, children = _records(Path("book.pdf"), "book", "e" * 64, Config())
    assert len(children) > 16
    write_manifests(tmp_path, parents, children)

    class Store:
        def __init__(self) -> None:
            self.calls = 0

        def ensure(self, rows: list) -> None:
            self.calls += 1

    class Embeddings:
        def __init__(self, fail: bool) -> None:
            self.fail = fail
            self.calls = 0

        def encode(self, texts: list[str], *, normalize_embeddings: bool) -> np.ndarray:
            self.calls += 1
            if self.fail and self.calls == 2:
                raise RuntimeError("embedding interrupted")
            return np.ones((len(texts), 384), dtype=np.float32)

    client = QdrantClient(":memory:")
    store = Store()
    with pytest.raises(RuntimeError, match="interrupted"):
        stage(
            tmp_path,
            "v2",
            collection="test",
            parent_store=store,
            client=client,
            model=Embeddings(True),
        )
    assert client.count("test").count == 16
    assert stage(
        tmp_path,
        "v2",
        collection="test",
        parent_store=store,
        client=client,
        model=Embeddings(False),
    ) == len(children)
    assert client.count("test").count == len(children)
    children[0].span_end = 1
    write_manifests(tmp_path, parents, children)
    calls = store.calls
    with pytest.raises(ValueError, match="source span"):
        stage(
            tmp_path,
            "v2",
            collection="test",
            parent_store=store,
            client=client,
            model=Embeddings(False),
        )
    assert store.calls == calls


@pytest.mark.parametrize(
    "text",
    [
        "First line\nSecond line",
        "Plan | Dose\n--- | ---\nExercise | 11",
        "1. first\n2. second",
    ],
)
def test_multiline_text_keeps_exact_parent_spans(text: str) -> None:
    source = fragment(text, "#/texts/1", "document", [], [])
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        parents, children = _records(Path("book.pdf"), "book", "f" * 64, Config())
    assert parents[0].text == text
    assert children[0].text == text
    assert parents[0].text[children[0].span_start : children[0].span_end] == text


def test_split_multi_page_item_keeps_reported_range() -> None:
    source = fragment("Slow supported motion. " * 100, "#/texts/1", "document", [], [])
    source.pages = [1, 2]
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        _, children = _records(Path("book.pdf"), "book", "f" * 64, Config())
    assert len(children) > 1
    assert all((child.page_start, child.page_end) == (1, 2) for child in children)


def test_full_heading_path_must_fit_embedding_budget() -> None:
    path = ["verylongheading " * 200]
    source = fragment("Clinical instructions.", "#/texts/1", "#/texts/0", path, path)
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        with pytest.raises(ValueError, match="heading path"):
            _records(Path("book.pdf"), "book", "f" * 64, Config())


def test_h1_and_h2_text_uses_nearest_available_heading() -> None:
    document = DoclingDocument(name="test")
    h1 = document.add_heading("Chapter", level=1)
    before_h2 = document.add_text(label=DocItemLabel.TEXT, text="Chapter overview.")
    h2 = document.add_heading("Treatment", level=2)
    before_h3 = document.add_text(label=DocItemLabel.TEXT, text="Treatment overview.")
    document.add_heading("Exercise", level=3)
    in_h3 = document.add_text(label=DocItemLabel.TEXT, text="Exercise details.")
    anchors = _anchors(document)
    assert anchors[before_h2.self_ref][0] == h1.self_ref
    assert anchors[before_h3.self_ref][0] == h2.self_ref
    assert anchors[before_h3.self_ref][1] == ["Chapter", "Treatment"]
    assert anchors[in_h3.self_ref][1] == ["Chapter", "Treatment", "Exercise"]


def test_manifest_rejects_missing_or_reordered_spans(tmp_path: Path) -> None:
    from rag.book_chunks import write_manifests

    path = ["Book", "Exercises"]
    fragments = [
        fragment("First complete paragraph.", "#/texts/1", "section", path, path),
        fragment("Second complete paragraph.", "#/texts/2", "section", path, path),
    ]
    with patch("rag.book_preprocessor._extract", return_value=(fragments, False)):
        parents, children = _records(Path("book.pdf"), "book", "a" * 64, Config())
    assert len(children) == 2
    for invalid in (children[:1], list(reversed(children))):
        write_manifests(tmp_path, parents, invalid)
        with pytest.raises(ValueError, match="reconstruct"):
            read_manifests(tmp_path)


def test_filtered_phase_context_cites_only_source_page() -> None:
    from rag.agentic_retrieval import Chunk, ChunkPayload, hydrate_parents
    from rag.parent_store import ParentRow

    text = "Phase II\nGentle movement.\nPhase V\nHeavy lifting."
    parent = ParentRow(id="parent", build_id="build", book="book", source_sha256="a" * 64,
                       heading_path=["Protocol"], page_start=2, page_end=9, text=text)
    start = text.index("Gentle movement.")
    payload = ChunkPayload(book="book", heading_path=["Protocol", "Phase II"],
                           text="Gentle movement.", page_start=3, page_end=3,
                           parent_id="parent", build_id="build", span_start=start,
                           span_end=start + len("Gentle movement."))
    result = hydrate_parents([("parent", "build")], [parent], [Chunk("child", payload)], "controlled_motion")
    assert len(result) == 1
    assert (result[0].page_start, result[0].page_end) == (3, 3)
    assert result[0].text == "Gentle movement."


def test_dashed_phase_heading_prevents_later_phase_leakage() -> None:
    path = ["Book", "Protocol"]
    source = fragment("Phase II\nGentle movement.\nPhase V — Heavy resistance\n" +
                      "Heavy lifting. " * 200, "#/texts/1", "section", path, path)
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        parents, children = _records(Path("book.pdf"), "book", "a" * 64, Config())
    later = [child for child in children if "Heavy lifting" in child.text]
    assert len(later) > 1
    assert all(child.heading_path[-1] == "Phase V — Heavy resistance" for child in later)
    assert "Phase V — Heavy resistance" in parents[0].text


def test_unknown_phase_label_rejects_ambiguous_source() -> None:
    path = ["Book", "Protocol"]
    source = fragment("Phase II\nGentle movement.\nPhase VII — Heavy lifting\nExercise.",
                      "#/texts/1", "section", path, path)
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        with pytest.raises(ValueError, match="Ambiguous phase label"):
            _records(Path("book.pdf"), "book", "a" * 64, Config())


def test_ocr_corruption_reports_page_and_source_item() -> None:
    source = fragment("damaged \ufffd", "#/texts/9", "document", [], [], 4)
    with patch("rag.book_preprocessor._extract", return_value=([source], True)):
        with pytest.raises(ValueError, match=r"pages \[4\], items \['#/texts/9'\]"):
            _records(Path("book.pdf"), "book", "a" * 64, Config())


def test_unstructured_phase_mention_is_rejected() -> None:
    source = fragment("Phase II\nGentle motion.\nContinue in Phase V with heavy lifting.",
                      "#/texts/1", "document", [], [])
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        with pytest.raises(ValueError, match="Ambiguous phase label"):
            _records(Path("book.pdf"), "book", "a" * 64, Config())


def test_filtered_phase_excerpts_have_distinct_ids() -> None:
    from rag.agentic_retrieval import Chunk, ChunkPayload, hydrate_parents
    from rag.parent_store import ParentRow

    text = "Phase II\nFirst movement.\nSecond movement."
    parent = ParentRow(id="parent", build_id="build", book="book", source_sha256="a" * 64,
                       heading_path=["Protocol"], page_start=1, page_end=2, text=text)
    chunks = []
    for page, excerpt in enumerate(("First movement.", "Second movement."), start=1):
        start = text.index(excerpt)
        payload = ChunkPayload(book="book", heading_path=["Protocol", "Phase II"], text=excerpt,
                               page_start=page, page_end=page, parent_id="parent", build_id="build",
                               span_start=start, span_end=start + len(excerpt))
        chunks.append(Chunk(str(page), payload))
    result = hydrate_parents([("parent", "build")], [parent], chunks, "controlled_motion")
    assert len(result) == 2
    assert len({item.section_id for item in result}) == 2
    assert [(item.page_start, item.page_end) for item in result] == [(1, 1), (2, 2)]


def test_later_surgery_mention_does_not_discard_conservative_parent() -> None:
    from rag.agentic_retrieval import hydrate_parents
    from rag.parent_store import ParentRow

    parent = ParentRow(id="parent", build_id="build", book="book", source_sha256="a" * 64,
                       heading_path=["Conservative care"], page_start=1, page_end=1,
                       text="Use gentle movement.\nSurgery is a later option.")
    assert hydrate_parents([("parent", "build")], [parent])[0].text == parent.text


def test_unknown_phase_in_heading_rejects_ambiguous_source() -> None:
    path = ["Book", "Protocol", "Phase VII — Heavy lifting"]
    source = fragment("Exercise.", "#/texts/1", "document", path, path)
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        with pytest.raises(ValueError, match="Ambiguous phase heading"):
            _records(Path("book.pdf"), "book", "a" * 64, Config())



def test_ambiguous_phase_diagnostic_reports_heading_and_location() -> None:
    path = ["Book", "Protocol", "Phase VII — Heavy lifting"]
    source = fragment("Exercise.", "#/texts/9", "section", path, path, 7)
    with patch("rag.book_preprocessor._extract", return_value=([source], False)):
        with pytest.raises(ValueError, match=r"Phase VII.*pages \[7\].*#/texts/9"):
            _records(Path("book.pdf"), "book", "a" * 64, Config())
