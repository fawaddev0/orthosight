"""Source-preserving protocol phase boundaries and rehab-phase preferences."""
from __future__ import annotations

import re
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from typing import Protocol

PHASE_LABEL = re.compile(r'^\s*(?:[•*-]\s*)?Phase\s+(?:VI|IV|V|III|II|I|[1-6])[ab]?(?:\s*[:—–-]\s*.*)?\s*$', re.IGNORECASE)
PHASE_NUMBER = re.compile(r'\bphase\s+(VI|IV|V|III|II|I|[1-6])([ab]?)(?=\W|$)', re.IGNORECASE)
CONTINUED = re.compile(r'\s*[—–-]\s*cont[’\']?d\s*$', re.IGNORECASE)
PREFERRED_PHASES: dict[str, set[str]] = {
    'protection': {'I'}, 'controlled_motion': {'II', 'III', 'IV', 'IVA'},
    'return_to_function': {'IVB', 'V', 'VI'},
}


class ParsedBlock(Protocol):
    page: int
    kind: str
    level: int
    source_id: str
    region: str
    lines: list[str]
    closes_callout: bool


@dataclass
class PhaseBlock:
    page: int
    kind: str
    level: int
    source_id: str
    region: str
    lines: list[str]
    closes_callout: bool


def phase_priority(headings: Sequence[str], rehab_phase: str | None) -> int:
    preferred = PREFERRED_PHASES.get(rehab_phase or '')
    if preferred is None:
        return 1
    match = next((match for heading in reversed(headings) if (match := PHASE_NUMBER.search(heading))), None)
    if match is None:
        return 1
    number = match[1].upper()
    number = {'1': 'I', '2': 'II', '3': 'III', '4': 'IV', '5': 'V', '6': 'VI'}.get(number, number)
    return 0 if number + match[2].upper() in preferred else 2


def phase_blocks(blocks: Sequence[ParsedBlock]) -> Iterator[ParsedBlock]:
    title = ''
    level = 0
    for block in blocks:
        if block.kind == 'dropped' or block.region != 'main':
            yield block
            continue
        text = ' '.join(block.lines).strip()
        if block.kind == 'heading' and not PHASE_LABEL.fullmatch(text):
            canonical = CONTINUED.sub('', text)
            if title and canonical.casefold() == title.casefold():
                continue  # Repeated running protocol title does not end the current phase.
            if re.search(r'protocol|nonoperative management', canonical, re.IGNORECASE):
                title, level = canonical, block.level
            elif title and block.level <= level:
                title, level = '', 0
            yield block
            continue
        if not title:
            yield block
            continue
        pending: list[str] = []
        for line in block.lines:
            if PHASE_LABEL.fullmatch(line.strip()):
                if pending:
                    yield PhaseBlock(block.page, 'text', 0, block.source_id, block.region, pending, block.closes_callout)
                    pending = []
                yield PhaseBlock(block.page, 'heading', level + 1, block.source_id, block.region,
                                 [line.strip().lstrip('•*-').strip()], False)
            else:
                pending.append(line)
        if pending:
            yield PhaseBlock(block.page, block.kind, block.level, block.source_id, block.region, pending, block.closes_callout)
