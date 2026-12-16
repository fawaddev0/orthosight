"""Structural parent passages and token-limited searchable children."""
from __future__ import annotations

import re
import uuid
from collections.abc import Iterable
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import TYPE_CHECKING

from pydantic import BaseModel, Field
from tokenizers import Tokenizer

if TYPE_CHECKING or __package__:
    from .protocol_phases import ParsedBlock, phase_blocks
    from .text_boundaries import is_bounded_callout, join_lines
else:
    from protocol_phases import ParsedBlock, phase_blocks
    from text_boundaries import is_bounded_callout, join_lines

TOKENIZER_REVISION = '9b09f79fe618f3969e13e52f12c01de64145ebc0'
TOKENIZER_PATH = Path(__file__).parent / 'assets/bge-small-en-v1.5/tokenizer.json'
BIBLIOGRAPHY_HEADING = re.compile(
    r'(?:references?|bibliography|further reading|suggested readings?|recommended readings?|works cited):?',
    re.IGNORECASE,
)


class Parent(BaseModel):
    id: str
    book: str
    source_sha256: str
    heading_path: list[str]
    page_start: int = Field(ge=1)
    page_end: int = Field(ge=1)
    text: str = Field(min_length=1)
    fallback: bool
    needs_review: bool = False
    ready_for_embedding: bool = True


class Child(BaseModel):
    id: str
    parent_id: str
    book: str
    heading_path: list[str]
    heading_prefix: str
    text: str = Field(min_length=1)
    source_ids: list[str]
    page_start: int = Field(ge=1)
    page_end: int = Field(ge=1)
    span_start: int | None = Field(default=None, ge=0)
    span_end: int | None = Field(default=None, ge=0)

    @property
    def embedding_text(self) -> str:
        return f'{self.heading_prefix}\n{self.text}' if self.heading_prefix else self.text


@dataclass(frozen=True)
class Fragment:
    text: str
    source_ids: tuple[str, ...]
    pages: tuple[int, ...]


@lru_cache(maxsize=1)
def tokenizer() -> Tokenizer:
    return Tokenizer.from_file(str(TOKENIZER_PATH))


def count_tokens(text: str) -> int:
    return len(tokenizer().encode(text, add_special_tokens=True).ids)


def heading_prefix(path: list[str]) -> str:
    chosen: list[str] = []
    for heading in reversed(path):
        candidate = ' > '.join([heading, *chosen])
        if len(tokenizer().encode(candidate, add_special_tokens=False).ids) <= 64:
            chosen.insert(0, heading)
        else:
            break
    if not chosen and path:
        text = path[-1]
        while text and len(tokenizer().encode(text, add_special_tokens=False).ids) > 64:
            text = text[1:]
        chosen = [text]
    return ' > '.join(chosen)


def _split_text(text: str, prefix: str) -> list[str]:
    parts: list[str] = []
    remaining = text.strip()
    while remaining:
        def fits(value: str) -> bool:
            return (len(tokenizer().encode(value, add_special_tokens=False).ids) <= 384
                    and count_tokens(f'{prefix}\n{value}' if prefix else value) <= 512)
        if fits(remaining):
            parts.append(remaining)
            break
        low, high = 1, len(remaining)
        while low < high:
            mid = (low + high + 1) // 2
            if fits(remaining[:mid]):
                low = mid
            else:
                high = mid - 1
        cut = low
        sentence_breaks = list(re.finditer(r'[.!?]\s+', remaining[:cut]))
        if sentence_breaks and sentence_breaks[-1].end() >= cut // 2:
            cut = sentence_breaks[-1].end()
        else:
            space = remaining.rfind(' ', 0, cut)
            if space >= cut // 2:
                cut = space
        parts.append(remaining[:cut].strip())
        remaining = remaining[cut:].strip()
    return parts


def build_chunks(
    blocks: list[ParsedBlock], book: str, source_sha256: str, *,
    compound_prefixes: Iterable[str] | None = None,
) -> tuple[list[Parent], list[Child]]:
    """Build sections from headings before any cross-page continuation repair."""
    sections: list[tuple[list[str], list[Fragment], bool]] = []
    stack: list[tuple[int, str]] = []
    current: list[Fragment] = []
    current_path: list[str] = []
    fallback = True
    in_callout = False
    bibliography_level: int | None = None

    def flush() -> None:
        nonlocal current
        if current:
            sections.append((current_path.copy(), current, fallback))
            current = []

    for block in phase_blocks(blocks):
        if block.kind == 'dropped' or block.region != 'main':
            continue
        lines = [line.strip() for line in block.lines if line.strip()]
        text = join_lines(lines, compound_prefixes)
        if not text:
            continue
        if bibliography_level is not None:
            caption = re.match(
                r'^(?:fig(?:ure)?s?|table|plate|photo(?:graph)?|illustration|image|diagram|chart|graph)\.?\s*[\dIVXivx]+',
                text, re.IGNORECASE,
            )
            if block.kind == 'heading' and block.level <= bibliography_level:
                bibliography_level = None
            elif not caption:
                continue
        if block.kind == 'heading':
            flush()
            if BIBLIOGRAPHY_HEADING.fullmatch(text):
                bibliography_level = block.level
                continue
            in_callout = is_bounded_callout(text)
            if in_callout:
                current_path = [title for _, title in stack] + [text]
                fallback = False
                continue
            while stack and stack[-1][0] >= block.level:
                stack.pop()
            stack.append((block.level, text))
            current_path = [title for _, title in stack]
            fallback = False
        elif block.kind == 'text':
            if in_callout and block.closes_callout:
                flush()
                current_path = [title for _, title in stack]
                fallback = not stack
                in_callout = False
            # Retain distinct blocks and source IDs; page and heading boundaries are never inferred.
            units: list[list[str]] = []
            for line in lines:
                if units and not re.match(r'^\s*(?:[-*•]|\d+[.)])\s+', line):
                    units[-1].append(line)
                else:
                    units.append([line])
            fragments = [join_lines(unit, compound_prefixes) for unit in units]
            if fallback:
                fragments = []
                rest = text
                while rest:
                    end = min(len(rest), 2400)
                    while len(rest[:end].encode('utf-8')) > 2400:
                        end -= 1
                    if end < len(rest) and not rest[end].isspace():
                        boundary = rest.rfind(' ', 0, end)
                        if boundary > 0:
                            end = boundary + 1
                    fragments.append(rest[:end])
                    rest = rest[end:]
            for item in fragments:
                if fallback and current and len(('\n\n'.join([*(f.text for f in current), item])).encode('utf-8')) > 2400:
                    flush()
                page = block.page + 1
                previous = current[-1] if current else None
                if (previous and previous.pages[-1] + 1 == page
                        and re.search(r'(?:[A-Za-z]-|\b(?:and|or|the|of|to|with|for|in|that|this|a|an))$', previous.text, re.IGNORECASE)
                        and item[:1].islower()):
                    current[-1] = Fragment(join_lines([previous.text, item], compound_prefixes),
                                           (*previous.source_ids, block.source_id),
                                           (*previous.pages, page))
                else:
                    current.append(Fragment(item, (block.source_id,), (page,)))
    flush()
    parents: list[Parent] = []
    children: list[Child] = []
    for section_index, (path, section_fragments, is_fallback) in enumerate(sections):
        parent_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f'{source_sha256}:section:{section_index}'))
        parent = Parent(id=parent_id, book=book, source_sha256=source_sha256,
                        heading_path=path, page_start=min(page for f in section_fragments for page in f.pages),
                        page_end=max(page for f in section_fragments for page in f.pages),
                        text='\n\n'.join(f.text for f in section_fragments), fallback=is_fallback,
                        needs_review=any(re.search(
                            r'(?:[A-Za-z]-|\b(?:and|or|the|of|to|with|for|in|that|this|a|an))$', f.text, re.IGNORECASE)
                            for f in section_fragments))
        parents.append(parent)
        prefix = heading_prefix(path)
        for fragment in section_fragments:
            for piece in _split_text(fragment.text, prefix):
                child_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f'{parent_id}:child:{len(children)}'))
                children.append(Child(id=child_id, parent_id=parent_id, book=book,
                                      heading_path=path, heading_prefix=prefix, text=piece,
                                      source_ids=list(fragment.source_ids), page_start=min(fragment.pages),
                                      page_end=max(fragment.pages)))
    return parents, children


def write_manifests(out: Path, parents: list[Parent], children: list[Child]) -> None:
    for name, records in (('parents.jsonl', parents), ('children.jsonl', children)):
        (out / name).write_text(''.join(record.model_dump_json() + '\n' for record in records), encoding='utf-8')
