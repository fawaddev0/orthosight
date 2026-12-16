"""Convert PDFs to linked RAG passages with LangChain and Docling."""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import re
import sys
import tempfile
import uuid
from collections.abc import Iterator
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING, Protocol, cast

from docling.datamodel.base_models import ConversionStatus, InputFormat
from docling.datamodel.document import ConversionResult
from docling.datamodel.pipeline_options import (
    HeadingHierarchyOptions,
    OcrMode,
    PdfPipelineOptions,
    RapidOcrOptions,
)
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling_core.transforms.chunker.base import BaseChunk
from docling_core.transforms.chunker.hierarchical_chunker import HierarchicalChunker
from docling_core.transforms.chunker.hybrid_chunker import HybridChunker
from docling_core.transforms.chunker.tokenizer.huggingface import HuggingFaceTokenizer
from docling_core.transforms.serializer.base import (
    BaseDocSerializer,
    BaseSerializerProvider,
    SerializationResult,
)
from docling_core.transforms.serializer.common import create_ser_result
from docling_core.transforms.serializer.markdown import MarkdownDocSerializer
from docling_core.types.doc.base import BoundingBox, CoordOrigin
from docling_core.types.doc.document import DoclingDocument
from docling_core.types.doc.items.node import NodeItem
from docling_core.types.doc.items.text import SectionHeaderItem, TextItem, TitleItem
from docling_core.types.doc.labels import DocItemLabel
from langchain_docling import DoclingLoader
from langchain_docling.loader import ExportType
from pydantic import BaseModel, Field, PrivateAttr
from transformers import PreTrainedTokenizerFast
from transformers.tokenization_utils_base import PreTrainedTokenizerBase

if TYPE_CHECKING or __package__:
    from .book_chunks import (
        BIBLIOGRAPHY_HEADING,
        TOKENIZER_PATH,
        Child,
        Parent,
        count_tokens,
        write_manifests,
    )
    from .protocol_phases import PHASE_LABEL, PHASE_NUMBER
else:
    from book_chunks import (
        BIBLIOGRAPHY_HEADING,
        TOKENIZER_PATH,
        Child,
        Parent,
        count_tokens,
        write_manifests,
    )
    from protocol_phases import PHASE_LABEL, PHASE_NUMBER

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Config:
    ocr: bool = True
    force_ocr: bool = False


class TokenizerFactory(Protocol):
    def __call__(self, *, tokenizer_file: str) -> PreTrainedTokenizerBase: ...


class Provenance(BaseModel):
    page_no: int = Field(ge=1)


class SourceItem(BaseModel):
    self_ref: str = Field(min_length=1)
    prov: list[Provenance] = Field(min_length=1)


class DocMeta(BaseModel):
    doc_items: list[SourceItem] = Field(min_length=1)
    headings: list[str] = Field(default_factory=list)


class CapturingChunker(HierarchicalChunker):
    _document: DoclingDocument | None = PrivateAttr(default=None)

    def contextualize(self, chunk: BaseChunk) -> str:
        return chunk.text

    def chunk(self, dl_doc: DoclingDocument, **kwargs: object) -> Iterator[BaseChunk]:
        self._document = dl_doc
        return super().chunk(dl_doc, **kwargs)


class BodyHybridChunker(HybridChunker):
    def contextualize(self, chunk: BaseChunk) -> str:
        headings = getattr(chunk.meta, "headings", None) or []
        prefix = " > ".join(headings)
        return f"{prefix}\n{chunk.text}" if prefix else chunk.text


class SourceTextSerializer(MarkdownDocSerializer):
    def serialize(
        self,
        *,
        item: NodeItem | None = None,
        list_level: int = 0,
        is_inline_scope: bool = False,
        visited: set[str] | None = None,
        **kwargs: object,
    ) -> SerializationResult:
        if isinstance(item, TextItem):
            if visited is not None:
                visited.add(item.self_ref)
            return create_ser_result(text=item.text, span_source=item)
        return super().serialize(
            item=item,
            list_level=list_level,
            is_inline_scope=is_inline_scope,
            visited=visited,
            **kwargs,
        )


class SourceSerializerProvider(BaseSerializerProvider):
    def get_serializer(self, doc: DoclingDocument) -> BaseDocSerializer:
        return SourceTextSerializer(doc=doc)


class CheckingConverter:
    def __init__(self, converter: DocumentConverter, ocr: bool = True) -> None:
        self.converter = converter
        self.ocr = ocr
        self.unrecovered: set[str] = set()

    def convert(self, source: str) -> ConversionResult:
        result = self.converter.convert(source=source, raises_on_error=True)
        if result.status != ConversionStatus.SUCCESS or result.errors:
            raise ValueError(f"Docling conversion was incomplete: {result.status}")
        if self.ocr:
            self._recover(source, result)
        return result

    def _recover(self, source: str, result: ConversionResult) -> None:
        defective = []
        for item, _ in result.document.iterate_items():
            if isinstance(item, TextItem) and (
                re.search(r"[\ue000-\uf8ff\ufffd]", item.text)
                or any(re.match(r"^\s*(?:[•*-]\s*)?phase\b", line, re.IGNORECASE)
                       and not PHASE_NUMBER.search(line) for line in item.text.splitlines())
            ):
                defective.append(item)
        pages: dict[int, list[TextItem]] = {}
        for item in defective:
            source_pages = {p.page_no for p in item.prov}
            if len(source_pages) > 1:
                logger.warning("Unrecovered multi-page source item %s on pages %s", item.self_ref, sorted(source_pages))
                self.unrecovered.add(item.self_ref)
                continue
            if not source_pages:
                raise ValueError(f"Cannot locate damaged item {item.self_ref}: pages {[p.page_no for p in item.prov]}")
            pages.setdefault(item.prov[0].page_no, []).append(item)
        for page, items in pages.items():
            results: list[ConversionResult] = []
            native_first = any(any(re.match(r"^\s*(?:[•*-]\s*)?phase\b", line, re.IGNORECASE)
                                   for line in item.text.splitlines()) for item in items)
            if native_first:
                results.append(_load_converter(False, False).convert(source=source, page_range=(page, page), raises_on_error=True))
            used: set[str] = set()
            for item in items:
                box = _item_bbox(item)
                phase_label = any(re.match(r"^\s*(?:[•*-]\s*)?phase\b", line, re.IGNORECASE)
                                  and not PHASE_NUMBER.search(line) for line in item.text.splitlines())
                pieces = re.split(r"[\ue000-\uf8ff\ufffd]+", item.text)
                if len(pieces) == 1:
                    pieces = re.split(r"(?i)(?<=phase)\s+\S+", item.text, maxsplit=1)
                def normalized(value: str) -> str:
                    return " ".join(value.split()).casefold()
                def context_matches(value: str, fragments: list[str] = pieces) -> bool:
                    remaining = normalized(value)
                    contexts = [normalized(piece) for piece in fragments if piece.strip()]
                    if not contexts:
                        return False
                    for context in contexts:
                        position = remaining.find(context)
                        if position < 0:
                            return False
                        remaining = remaining[position + len(context):]
                    return True
                matches: list[TextItem] = []
                for attempt in range(2 if native_first else 1):
                    if attempt >= len(results):
                        results.append(_load_converter(True, True).convert(source=source, page_range=(page, page), raises_on_error=True))
                    recovered = results[attempt]
                    if recovered.status != ConversionStatus.SUCCESS or recovered.errors:
                        raise ValueError(f"Recovery failed on page {page}, item {item.self_ref}")
                    candidates = [node for node, _ in recovered.document.iterate_items() if isinstance(node, TextItem) and node.prov and {p.page_no for p in node.prov} == {page}]
                    matches = [candidate for candidate in candidates
                               if candidate.label == item.label and f"{attempt}:{candidate.self_ref}" not in used
                               and box.coord_origin == _item_bbox(candidate).coord_origin
                               and box.intersection_over_self(_item_bbox(candidate)) >= 0.8
                               and _item_bbox(candidate).intersection_over_self(box) >= 0.8
                               and not re.search(r"[\ue000-\uf8ff\ufffd]", candidate.text)
                               and context_matches(candidate.text)
                               and (not phase_label
                                    or any(PHASE_LABEL.fullmatch(line.strip()) for line in candidate.text.splitlines()))]
                    if len(matches) > 1:
                        break
                    if matches:
                        break
                if len(matches) != 1:
                    if phase_label:
                        raise ValueError(f"Cannot safely recover phase on page {page}, item {item.self_ref}")
                    logger.warning("Unrecovered source text on page %s, item %s", page, item.self_ref)
                    self.unrecovered.add(item.self_ref)
                    continue
                used.add(f"{attempt}:{matches[0].self_ref}")
                item.text = matches[0].text


def _item_bbox(item: TextItem) -> BoundingBox:
    boxes = [entry.bbox for entry in item.prov]
    if not boxes or any(box.coord_origin != boxes[0].coord_origin for box in boxes):
        raise ValueError(f"Cannot locate damaged item {item.self_ref}: missing or inconsistent geometry")
    top_left = boxes[0].coord_origin == CoordOrigin.TOPLEFT
    return BoundingBox(l=min(box.l for box in boxes), r=max(box.r for box in boxes),
                       t=(min if top_left else max)(box.t for box in boxes),
                       b=(max if top_left else min)(box.b for box in boxes),
                       coord_origin=boxes[0].coord_origin)


@dataclass
class Fragment:
    text: str
    path: list[str]
    parent_path: list[str]
    anchor: str
    source_ids: list[str]
    pages: list[int]
    anchor_level: int = 0


@lru_cache(maxsize=3)
def _load_converter(force_ocr: bool, ocr: bool) -> DocumentConverter:
    options = PdfPipelineOptions(
        do_ocr=ocr,
        ocr_options=RapidOcrOptions(
            backend="torch",
            lang=["en"],
            mode=OcrMode.FULL_PAGE if force_ocr else OcrMode.DEFAULT,
            replace_broken_text_layer=True,
        ),
        heading_hierarchy_options=HeadingHierarchyOptions(enabled=True),
    )
    return DocumentConverter(
        format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)}
    )


def _anchors(
    document: DoclingDocument,
) -> dict[str, tuple[str, list[str], list[str], int]]:
    headings: list[tuple[int, str, str]] = []
    mapping: dict[str, tuple[str, list[str], list[str], int]] = {}
    for item, _ in document.iterate_items(with_groups=True):
        if isinstance(item, (SectionHeaderItem, TitleItem)):
            level = item.level if isinstance(item, SectionHeaderItem) else 0
            headings = [heading for heading in headings if heading[0] < level]
            headings.append((level, item.text, item.self_ref))
            eligible = [heading for heading in headings if heading[0] <= 3]
            anchor = eligible[-1] if eligible else (0, "", "document")
            mapping[item.self_ref] = (
                anchor[2],
                [heading[1] for heading in eligible],
                [heading[1] for heading in headings],
                anchor[0],
            )
        else:
            eligible = [heading for heading in headings if heading[0] <= 3]
            anchor = eligible[-1] if eligible else (0, "", "document")
            mapping[item.self_ref] = (
                anchor[2],
                [heading[1] for heading in eligible],
                [heading[1] for heading in headings],
                anchor[0],
            )
    return mapping


def _extract(path: Path, force_ocr: bool, ocr: bool) -> tuple[list[Fragment], bool]:
    chunker = CapturingChunker(always_emit_headings=True)
    converter = CheckingConverter(_load_converter(force_ocr, ocr), ocr)
    loader = DoclingLoader(
        file_path=str(path),
        converter=converter,
        export_type=ExportType.DOC_CHUNKS,
        chunker=chunker,
    )
    raw = list(loader.lazy_load())
    if chunker._document is None:
        raise ValueError("Docling returned no document")
    anchors = _anchors(chunker._document)
    fragments: list[Fragment] = []
    corrupt = False
    for item in raw:
        meta = DocMeta.model_validate(item.metadata.get("dl_meta"))
        text = item.page_content.strip()
        if not text and meta.headings:
            text = meta.headings[-1]
            meta.doc_items = [meta.doc_items[-1]]
        if not text:
            continue
        if re.search(r"[\ue000-\uf8ff\ufffd]", text + " ".join(meta.headings)):
            source_pages = {p.page_no for entry in meta.doc_items for p in entry.prov}
            if converter.unrecovered.intersection(entry.self_ref for entry in meta.doc_items):
                logger.warning("Unrecovered source text on pages %s, items %s", sorted(source_pages), [entry.self_ref for entry in meta.doc_items])
            else:
                corrupt = True
        refs = [entry.self_ref for entry in meta.doc_items]
        positions = [anchors[ref] for ref in refs if ref in anchors]
        if (
            not positions
            or len(positions) != len(refs)
            or len({position[0] for position in positions}) != 1
            or any(position[2] != positions[0][2] for position in positions)
        ):
            raise ValueError(
                "Docling chunk crosses section boundaries or lacks section provenance"
            )
        anchor, parent_path, full_path, anchor_level = positions[0]
        if any(BIBLIOGRAPHY_HEADING.fullmatch(heading) for heading in full_path):
            continue
        fragments.append(
            Fragment(
                text=text,
                path=full_path,
                parent_path=parent_path,
                anchor=anchor,
                anchor_level=anchor_level,
                source_ids=refs,
                pages=[p.page_no for entry in meta.doc_items for p in entry.prov],
            )
        )
    if not fragments:
        raise ValueError("Docling produced no usable text")
    return fragments, corrupt


def _records(
    path: Path, book: str, source_hash: str, config: Config
) -> tuple[list[Parent], list[Child]]:
    fragments, corrupt = _extract(path, config.force_ocr, config.ocr)
    if corrupt:
        affected = [f"pages {fragment.pages}, items {fragment.source_ids}" for fragment in fragments
                    if re.search(r"[\ue000-\uf8ff\ufffd]", fragment.text + " ".join(fragment.path))]
        raise ValueError(
            "Docling returned corrupted private-use or replacement glyphs after OCR: "
            + ("; ".join(affected) if affected else "source location unavailable")
        )
    sections: list[list[Fragment]] = []
    for fragment in fragments:
        if not sections or sections[-1][0].anchor != fragment.anchor:
            sections.append([])
        sections[-1].append(fragment)
    tokenizer_factory = cast(TokenizerFactory, PreTrainedTokenizerFast)
    tokenizer = HuggingFaceTokenizer(
        tokenizer=tokenizer_factory(tokenizer_file=str(TOKENIZER_PATH)), max_tokens=148
    )
    hybrid = BodyHybridChunker(
        tokenizer=tokenizer,
        merge_peers=False,
        serializer_provider=SourceSerializerProvider(),
    )
    parents: list[Parent] = []
    children: list[Child] = []
    for group in sections:
        first = group[0]
        section_id = str(
            uuid.uuid5(
                uuid.NAMESPACE_URL,
                f"{source_hash}:{first.anchor}:{first.source_ids[0]}",
            )
        )
        all_pages = [page for fragment in group for page in fragment.pages]
        # Keep deeper headings in the full parent, so phase boundaries remain visible.
        body_parts: list[str] = []
        synthetic = DoclingDocument(name=book)
        origins: dict[str, Fragment] = {}
        paths: dict[str, list[str]] = {}
        previous_path: list[str] = []
        phase = ""
        for fragment in group:
            for heading in fragment.path:
                if (re.match(r"^\s*phase\b", heading, re.IGNORECASE)
                        and not PHASE_NUMBER.search(heading)):
                    raise ValueError(
                        f"Ambiguous phase heading {heading!r} in source: "
                        f"pages {fragment.pages}, items {fragment.source_ids}"
                    )
            if count_tokens(" > ".join(fragment.path)) >= 150:
                raise ValueError(
                    "Full heading path leaves no room in the embedding token budget"
                )
            if fragment.path != previous_path:
                shared = 0
                for left, right in zip(previous_path, fragment.path):
                    if left != right:
                        break
                    shared += 1
                if shared == len(fragment.path) and shared < len(previous_path):
                    shared -= 1
                for level, heading in enumerate(
                    fragment.path[shared:], start=shared + 1
                ):
                    synthetic.add_heading(text=heading, level=level)
                    if level > len(first.parent_path):
                        body_parts.append(heading)
                previous_path = fragment.path
                phase = ""
            lines: list[str] = []
            for line in fragment.text.splitlines():
                if ((PHASE_NUMBER.search(line) or re.match(r"^\s*(?:[•*-]\s*)?phase\b", line, re.IGNORECASE))
                        and not PHASE_LABEL.fullmatch(line.strip())):
                    raise ValueError(
                        f"Ambiguous phase label {line!r} in source text: "
                        f"pages {fragment.pages}, items {fragment.source_ids}"
                    )
                if PHASE_LABEL.fullmatch(line.strip()):
                    if lines:
                        text = "\n".join(lines)
                        node = synthetic.add_text(label=DocItemLabel.TEXT, text=text)
                        origins[node.self_ref] = fragment
                        paths[node.self_ref] = fragment.path + (
                            [phase] if phase else []
                        )
                        body_parts.append(text)
                        lines = []
                    heading = line.strip()
                    synthetic.add_heading(text=heading, level=len(fragment.path) + 1)
                    body_parts.append(heading)
                    phase = heading
                else:
                    lines.append(line)
            if lines:
                text = "\n".join(lines)
                node = synthetic.add_text(label=DocItemLabel.TEXT, text=text)
                origins[node.self_ref] = fragment
                paths[node.self_ref] = fragment.path + ([phase] if phase else [])
                body_parts.append(text)
        parent_text = "\n".join(body_parts)
        path_headings = first.parent_path
        parent = Parent(
            id=section_id,
            book=book,
            source_sha256=source_hash,
            heading_path=path_headings,
            page_start=min(all_pages),
            page_end=max(all_pages),
            text=parent_text,
            fallback=first.anchor_level < 3,
        )
        parents.append(parent)
        position = 0
        for chunk in hybrid.chunk(synthetic):
            meta = chunk.meta
            heading_path = list(getattr(meta, "headings", None) or [])
            raw_items = getattr(meta, "doc_items", [])
            source_fragments = [
                origins[item.self_ref] for item in raw_items if item.self_ref in origins
            ]
            if not source_fragments:
                raise ValueError("Hybrid chunk lacks source provenance")
            if any(
                paths[item.self_ref] != heading_path
                for item in raw_items
                if item.self_ref in paths
            ):
                raise ValueError("Hybrid chunk lost its full source heading path")
            start = parent_text.find(chunk.text, position)
            if start < 0:
                raise ValueError("Hybrid chunk cannot be located in its parent text")
            end = start + len(chunk.text)
            position = end
            prefix = " > ".join(heading_path)
            if count_tokens(f"{prefix}\n{chunk.text}" if prefix else chunk.text) > 150:
                raise ValueError("Heading and chunk exceed 150 BGE tokens")
            pages = [page for fragment in source_fragments for page in fragment.pages]
            source_ids = list(
                dict.fromkeys(
                    ref for fragment in source_fragments for ref in fragment.source_ids
                )
            )
            child_id = str(
                uuid.uuid5(uuid.NAMESPACE_URL, f"{section_id}:{start}:{end}")
            )
            children.append(
                Child(
                    id=child_id,
                    parent_id=section_id,
                    book=book,
                    heading_path=heading_path,
                    heading_prefix=prefix,
                    text=chunk.text,
                    source_ids=source_ids,
                    page_start=min(pages),
                    page_end=max(pages),
                    span_start=start,
                    span_end=end,
                )
            )
    if not children:
        raise ValueError("Docling produced no searchable chunks")
    return parents, children


def process_book(path: Path, out_root: Path, config: Config) -> dict[str, str | int]:
    if path.suffix.lower() != ".pdf":
        raise ValueError(f"Only PDF inputs are supported: {path}")
    source = path.resolve(strict=True)
    source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
    name = re.sub(r"[^\w-]+", "_", path.stem)
    out_root.mkdir(parents=True, exist_ok=True)
    output = out_root / name
    report_path = output / "report.json"
    if output.exists():
        if not report_path.exists():
            raise ValueError(f"Output directory already exists: {output}")
        previous = json.loads(report_path.read_text(encoding="utf-8"))
        if Path(previous["source"]).resolve() != source:
            raise ValueError(f"Output name collision for {path.name}")
    parents, children = _records(source, path.stem, source_hash, config)
    with tempfile.TemporaryDirectory(prefix=".docling-", dir=out_root) as temporary:
        work = Path(temporary)
        staged = work / "output"
        staged.mkdir()
        write_manifests(staged, parents, children)
        if __package__:
            from .linked_index import read_manifests
        else:
            sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
            from rag.linked_index import read_manifests
        read_manifests(staged)
        report: dict[str, str | int] = {
            "source": str(source),
            "source_sha256": source_hash,
            "parents": len(parents),
            "children": len(children),
        }
        (staged / "report.json").write_text(
            json.dumps(report, indent=2) + "\n", encoding="utf-8"
        )
        (staged / "clean.md").write_text(
            "\n\n".join(parent.text for parent in parents) + "\n", encoding="utf-8"
        )
        backup = work / "previous"
        if output.exists():
            output.rename(backup)
        try:
            staged.rename(output)
        except OSError:
            if backup.exists():
                backup.rename(output)
            raise
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Preprocess PDF books with Docling")
    parser.add_argument("input", type=Path, help="PDF file or directory of PDF books")
    parser.add_argument("-o", "--out", type=Path, default=Path("processed"))
    parser.add_argument("--force-ocr", action="store_true")
    args = parser.parse_args()
    paths = (
        [args.input]
        if args.input.is_file()
        else sorted(
            path
            for path in args.input.rglob("*")
            if path.is_file() and path.suffix.lower() == ".pdf"
        )
    )
    if not paths:
        parser.error("No PDF files found")
    failed = False
    for path in paths:
        try:
            process_book(path, args.out, Config(force_ocr=args.force_ocr))
        except Exception:
            logger.exception("Failed to process %s", path)
            failed = True
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
