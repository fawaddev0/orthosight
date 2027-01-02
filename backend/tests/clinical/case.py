"""Published observations for a single visit, separate from the reference label."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from simulators.patient_simulator import Responses


@dataclass(frozen=True, kw_only=True)
class PublishedCase:
    name: str
    source: str
    visit: str
    findings: str
    responses: Responses
    reference: Literal["frozen", "ac", "ghoa"]


type Replay = Callable[[PublishedCase], None]
