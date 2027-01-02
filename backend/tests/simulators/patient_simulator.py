"""Replay observations through the public engine without guessing missing answers."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

from decision_tree import (
    DecisionTree,
    DecisionTreeError,
    DiagnosisNode,
    InvalidChoiceError,
    Node,
    QuestionNode,
    ScreeningNode,
    evaluate_step,
)
from decision_tree.models import BodyMapNode, PatientProfileNode, SelfTestNode

type Profile = dict[str, str | list[str]]
type Responses = Mapping[str, str | list[str] | Profile]
type Verdict = Literal["PASS", "FAIL", "INCONCLUSIVE"]


@dataclass(frozen=True)
class SimulationResult:
    path: tuple[str, ...]
    condition: str | None = None
    unknown: tuple[str, ...] = ()

    def verdict(self, reference: str) -> Verdict:
        if self.unknown:
            return "INCONCLUSIVE"
        return "PASS" if self.condition == reference else "FAIL"


def _validate_profile(node: PatientProfileNode, profile: Profile) -> None:
    fields = {field.key: field for field in node.fields}
    for key, answer in profile.items():
        field = fields.get(key)
        if field is None or (field.input_type == "single_select") != isinstance(
            answer, str
        ):
            raise InvalidChoiceError(node.id, key)
        values = [answer] if isinstance(answer, str) else answer
        if not values or set(values) - {option.value for option in field.options}:
            raise InvalidChoiceError(node.id, key)
        if key == "healthHistory" and "none" in values and len(values) > 1:
            raise InvalidChoiceError(node.id, key)


def _validate_response(node: Node, response: str | list[str] | Profile) -> None:
    """Check supplied evidence even when an earlier gap prevents submission."""
    if isinstance(node, PatientProfileNode) and isinstance(response, dict):
        _validate_profile(node, response)
        return
    if (
        isinstance(node, ScreeningNode)
        and isinstance(response, list)
        and set(response) <= {flag.id for flag in node.red_flags}
    ):
        return
    if isinstance(response, str):
        if isinstance(node, BodyMapNode) and response in {
            h.value for h in node.hotspots
        }:
            return
        if isinstance(node, (QuestionNode, SelfTestNode)) and response in {
            option.value for option in node.options
        }:
            return
    raise InvalidChoiceError(node.id, "invalid published response")


class PatientSimulator:
    def __init__(self, tree: DecisionTree) -> None:
        self.tree = tree

    def simulate(self, responses: Responses) -> SimulationResult:
        """Score the shoulder diagnosis independently of later care questions."""
        for node_id, answer in responses.items():
            _validate_response(self.tree.get_node(node_id), answer)
        state: dict[str, str | list[str] | bool] = {}
        path: list[str] = []
        node: Node | None = self.tree.get_root_node()
        while node is not None:
            if node.id in path:
                raise AssertionError(f"Repeated node {node.id} after {path}")
            path.append(node.id)
            condition = state.get("shoulderCondition")
            if isinstance(condition, str):
                if "100" not in path or not (
                    {"3000", "3100", "3150"}.issubset(path)
                    or {"3500", "3510"}.issubset(path)
                    or "3700" in path
                ):
                    raise AssertionError(
                        f"Diagnosis bypassed screening or exam: {path}"
                    )
                return SimulationResult(tuple(path), condition)
            if isinstance(node, DiagnosisNode) and node.handoff is None:
                return SimulationResult(tuple(path))

            response = responses.get(node.id)
            if isinstance(node, PatientProfileNode):
                profile = response if isinstance(response, dict) else {}
                missing = tuple(
                    f.key for f in node.fields if f.required and f.key not in profile
                )
                if missing:
                    return SimulationResult(tuple(path), unknown=missing)
            elif response is None and not isinstance(node, DiagnosisNode):
                key = node.save_to if isinstance(node, BodyMapNode) else node.title
                return SimulationResult(tuple(path), unknown=(key,))

            try:
                node = evaluate_step(
                    self.tree,
                    node.id,
                    session_state=state,
                    answer=response if isinstance(response, str) else None,
                    selected_red_flags=response if isinstance(response, list) else None,
                    profile=response if isinstance(response, dict) else None,
                )
            except DecisionTreeError as error:
                error.add_note(f"Patient path: {path}")
                raise
        raise AssertionError(f"No diagnosis or documented evidence gap on path {path}")
