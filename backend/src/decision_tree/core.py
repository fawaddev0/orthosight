"""Read-only loader and lookup interface for the four decision tree layers."""

import re
from pathlib import Path

from pydantic import ValidationError

from .exceptions import (
    InvalidChoiceError,
    InvalidLayerError,
    InvalidTreeError,
    NodeNotFoundError,
)
from .models import (
    BodyMapNode,
    DiagnosisNode,
    InfoNode,
    Layer,
    Node,
    Option,
    PatientProfileNode,
    QuestionnaireEvalNode,
    QuestionNode,
    RouterNode,
    ScreeningNode,
    SelfTestNode,
)
from .scoring import calculate_fabq_scores, calculate_quickdash_score

SILENT_SHOULDER_HANDOFFS = frozenset({
    "0800", "400", "2800", "2801", "2802", "3910", "3990", "3960", "3961", "3982", "3984",
})
SILENT_HANDOFFS = SILENT_SHOULDER_HANDOFFS | {
    "0840", "UB190", "UB290", "UB390",
    "0810", "0830", "N200", "N290", "N390", "E400", "E410",
    "0820", "W410", "W450", "W451", "W452", "W453", "W454", "W455",
    "W3850", "W3851", "W3852", "W3853", "W3854", "W3855", "W3866", "W3960", "W3970", "W3990",
}

class DecisionTree:
    """Load and validate all layers without retaining patient state."""

    def __init__(self, data_dir: Path | None = None) -> None:
        directory = data_dir or Path(__file__).resolve().parents[3] / "data"
        layers: dict[str, Layer] = {}
        nodes: dict[str, Node] = {}
        node_layers: dict[str, str] = {}

        paths = {"0": directory / "layer0.json"}
        paths.update({str(i): directory / "shoulder" / f"layer{i}.json" for i in range(1, 5)})
        paths.update({f"elbow_{i}": directory / "elbow" / f"elbow_layer{i}.json" for i in (1, 3, 4)})
        paths.update({f"wrist_{i}": directory / "wrist" / f"wrist_layer{i}.json" for i in (1, 3, 4)})
        paths.update({f"neck_{i}": directory / "neck" / f"neck_layer{i}.json" for i in (1, 2, 3, 4)})
        paths.update({
            f"upper_back_{i}": directory / "upper-back" / f"upper_back_layer{i}.json"
            for i in range(1, 5)
        })
        for layer_id, path in paths.items():
            try:
                layer = Layer.model_validate_json(path.read_text(encoding="utf-8"))
            except (OSError, UnicodeError, ValidationError) as exc:
                raise InvalidTreeError(f"Cannot load valid layer {layer_id} from {path}") from exc
            if layer.id != layer_id:
                raise InvalidTreeError(f"Layer {layer_id} has ID {layer.id!r}")
            if layer.root_node_id not in layer.nodes:
                raise InvalidTreeError(f"Layer {layer_id} root {layer.root_node_id!r} does not exist")

            for node_id, node in layer.nodes.items():
                if node_id != node.id:
                    raise InvalidTreeError(f"Node key {node_id!r} differs from node ID {node.id!r}")
                if node_id in nodes:
                    raise InvalidTreeError(f"Duplicate node ID {node_id!r}")
                nodes[node_id] = node
                node_layers[node_id] = layer_id
            layers[layer_id] = layer

        self.patient_context: dict[str, str | list[str] | bool] = {}
        self._layers = layers
        self._nodes = nodes
        self._node_layers = node_layers
        self._validate_graph()

    def get_node(self, node_id: str) -> Node:
        """Return a validated node or raise ``NodeNotFoundError``."""
        try:
            return self._nodes[node_id]
        except KeyError as exc:
            raise NodeNotFoundError(node_id) from exc

    def get_layer(self, layer_id: int | str) -> Layer:
        """Return a copy of a validated layer or raise ``InvalidLayerError``."""
        try:
            return self._layers[str(layer_id)].model_copy(deep=True)
        except KeyError as exc:
            raise InvalidLayerError(layer_id) from exc

    def get_root_node(self, layer_id: int | str = 0) -> Node:
        """Return the root node for a layer."""
        layer = self.get_layer(layer_id)
        return self.get_node(layer.root_node_id)

    def get_next_node(
        self,
        node_id: str,
        answer: str | None = None,
        eval_scores: dict[str, float] | None = None,
        profile: dict[str, str | list[str]] | None = None,
        selected_red_flags: list[str] | None = None,
        patient_context: dict[str, str | list[str] | bool] | None = None,
    ) -> Node | None:
        """Resolve one edge, retaining context in the provided session."""
        context = self.patient_context if patient_context is None else patient_context
        history_in_context = context.get("healthHistory")
        if isinstance(history_in_context, list) and "none" in history_in_context and len(history_in_context) > 1:
            raise InvalidChoiceError(node_id, "healthHistory")
        node = self.get_node(node_id)
        target: str | None = None
        if isinstance(node, BodyMapNode):
            if answer is None:
                return None
            hotspot = next((item for item in node.hotspots if item.value == answer), None)
            if hotspot is None:
                raise InvalidChoiceError(node_id, answer)
            context[node.save_to] = answer
            target = hotspot.next_node_id
        elif isinstance(node, PatientProfileNode):
            if profile is None:
                return None
            fields = {field.key: field for field in node.fields}
            if set(profile) - fields.keys():
                raise InvalidChoiceError(node_id, "unknown profile field")
            for field in node.fields:
                value = profile.get(field.key)
                if value is None or value == "" or value == []:
                    if field.required:
                        raise InvalidChoiceError(node_id, f"missing {field.key}")
                    continue
                valid = {option.value for option in field.options}
                if field.input_type == "single_select":
                    if not isinstance(value, str) or value not in valid:
                        raise InvalidChoiceError(node_id, field.key)
                elif not isinstance(value, list) or not all(item in valid for item in value):
                    raise InvalidChoiceError(node_id, field.key)
            if (node.id in {"4100", "4500", "4700", "4750"}
                and profile.get("irritabilityLevel") != "severe_unable"
                and (profile.get("pacingTrack") is None or profile.get("escalation") is None)):
                raise InvalidChoiceError(node_id, "missing confidence or progress answer")
            history = profile.get("healthHistory")
            if isinstance(history, list) and "none" in history and len(history) > 1:
                raise InvalidChoiceError(node_id, "healthHistory")
            if node.id in {"N201", "N220", "N225", "UB300", "UB400"}:
                for field in node.fields:
                    selected = profile.get(field.key)
                    if isinstance(selected, list) and "none" in selected and len(selected) > 1:
                        raise InvalidChoiceError(node_id, field.key)
            context.update(profile)
            if node.id == "N201":
                context["neckRecoverySupport"] = profile.get("neckRecoveryBarriers") != ["none"]
            if node.id == "N225":
                level_hint = {
                    "upper_arm": "C5", "thumb_index": "C6",
                    "middle": "C7", "ring_pinky": "C8",
                }
                zone = profile.get("neckArmZone")
                if isinstance(zone, str) and zone in level_hint:
                    context["neckReportedLevelHint"] = level_hint[zone]
                else:
                    context.pop("neckReportedLevelHint", None)
            if node.id == "0210":
                context["acuteOverload"] = profile.get("onsetType") == "sudden"
                risks = {"diabetes", "smoking", "repetitive_grip", "overhead_load"}
                context["elevatedRisk"] = isinstance(history, list) and bool(risks.intersection(history))
            target = node.next_node_id
        elif isinstance(node, ScreeningNode):
            if selected_red_flags is not None and answer is not None:
                raise InvalidChoiceError(node_id, "submit only one screening answer")
            if selected_red_flags is not None:
                flags = selected_red_flags
            elif answer is None:
                return None
            else:
                flags = [] if answer == "none" else [answer]
            lookup = {flag.id: flag.next_node_id for flag in node.red_flags}
            if any(flag not in lookup for flag in flags):
                raise InvalidChoiceError(node_id, ", ".join(flags))
            targets = [lookup[flag] for flag in flags]
            target = next((item for item in targets if item.endswith("999")), targets[0] if targets else node.default_next_node_id)
        elif isinstance(node, (QuestionNode, SelfTestNode)):
            if answer is None:
                return None
            target = self._option_target(node.id, node.options, answer)
        elif isinstance(node, RouterNode):
            if node.id == "UB405" and context.get("wingingAndStrength") != "new_weakness":
                for key in ("triggerPointFeatures", "posturalFeatures", "wingingClues"):
                    carried = context.get(key)
                    if isinstance(carried, list) and "none" in carried and len(carried) > 1:
                        raise InvalidChoiceError(node_id, key)
            if answer is not None and node.options is not None:
                target = self._option_target(node.id, node.options, answer)
            else:
                for rule in node.rules:
                    result = self._evaluate_condition(rule.condition, context)
                    if result is None:
                        return None
                    if result:
                        target = rule.next_node_id
                        break
        elif isinstance(node, QuestionnaireEvalNode):
            if answer is not None and node.options is not None:
                target = self._option_target(node.id, node.options, answer)
            elif eval_scores is None:
                return None
            elif node.rules is not None:
                target = self._resolve_questionnaire_rule(node, answer, eval_scores)
            else:
                target = self._resolve_questionnaire_options(node, answer, eval_scores)
        elif isinstance(node, DiagnosisNode):
            if answer is not None or eval_scores is not None:
                raise InvalidChoiceError(node_id, answer or "unexpected evaluation scores")
            if node.context_updates:
                previous_acute = context.get("acuteOverload") is True
                previous_risk = context.get("elevatedRisk") is True
                context.update(node.context_updates)
                if "acuteOverload" in node.context_updates:
                    context["acuteOverload"] = previous_acute or context["acuteOverload"] is True
                if "elevatedRisk" in node.context_updates:
                    context["elevatedRisk"] = previous_risk or context["elevatedRisk"] is True
            target = node.handoff.next_node_id if node.handoff else None
        elif isinstance(node, InfoNode):
            return None
        return self.get_node(target) if target is not None else None

    @staticmethod
    def _option_target(node_id: str, options: tuple[Option, ...], answer: str) -> str:
        for option in options:
            if option.value == answer:
                return option.next_node_id
        raise InvalidChoiceError(node_id, answer)

    @staticmethod
    def _evaluate_condition(condition: str, context: dict[str, str | list[str] | bool]) -> bool | None:
        """Evaluate a restricted expression with three-valued missing-key logic."""
        if condition.strip() == "default":
            return True
        disjunction: list[bool | None] = []
        for group in condition.split("||"):
            conjunction: list[bool | None] = []
            for raw in group.split("&&"):
                atom = raw.strip()
                missing = re.fullmatch(r"missing\(([A-Za-z_][A-Za-z0-9_]*)\)", atom)
                comparison = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)\s*(==|!=)\s*'([^']*)'", atom)
                boolean_comparison = re.fullmatch(r"([A-Za-z_][A-Za-z0-9_]*)\s*(==|!=)\s*(true|false)", atom)
                membership = re.fullmatch(r"'([^']*)'\s+in\s+([A-Za-z_][A-Za-z0-9_]*)", atom)
                result: bool | None
                if missing:
                    result = missing.group(1) not in context
                elif comparison:
                    key, operator, value = comparison.groups()
                    current = context.get(key)
                    result = None if current is None else (current == value if operator == "==" else current != value)
                elif boolean_comparison:
                    key, operator, value = boolean_comparison.groups()
                    current = context.get(key)
                    expected = value == "true"
                    actual = current is True or current == "true"
                    result = actual == expected if operator == "==" else actual != expected
                elif membership:
                    value, key = membership.groups()
                    current = context.get(key)
                    result = None if current is None else isinstance(current, list) and value in current
                else:
                    raise InvalidTreeError(f"Invalid context condition {condition!r}")
                conjunction.append(result)
            disjunction.append(False if False in conjunction else None if None in conjunction else True)
        return True if True in disjunction else None if None in disjunction else False

    @staticmethod
    def _resolve_questionnaire_rule(
        node: QuestionnaireEvalNode,
        answer: str | None,
        eval_scores: dict[str, float] | None,
    ) -> str | None:
        """Resolve an explicit condition or evaluate score comparisons."""
        rules = node.rules
        if rules is None:
            raise InvalidChoiceError(node.id, "missing questionnaire rules")
        default_target: str | None = None
        for rule in rules:
            if rule.condition == "default":
                default_target = rule.next_node_id
                continue
            if answer is not None and rule.condition == answer:
                return rule.next_node_id

        if eval_scores is None:
            for rule in rules:
                if rule.condition in {"fabq_pa", "fabq_w", "score"}:
                    raise InvalidChoiceError(node.id, f"missing score {rule.condition!r}")
                match = re.fullmatch(
                    r"\s*([A-Za-z_][A-Za-z0-9_]*)\s*(>=|<=|==|!=|>|<)\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*",
                    rule.condition,
                )
                if match is not None:
                    raise InvalidChoiceError(node.id, f"missing score {match.group(1)!r}")
            if default_target is not None:
                return default_target
            raise InvalidChoiceError(node.id, answer or "missing evaluation scores")

        for rule in rules:
            if rule.condition == "default":
                continue
            match = re.fullmatch(
                r"\s*([A-Za-z_][A-Za-z0-9_]*)\s*(>=|<=|==|!=|>|<)\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*",
                rule.condition,
            )
            if match is None:
                if rule.condition in eval_scores:
                    return rule.next_node_id
                if rule.condition in {"fabq_pa", "fabq_w", "score"}:
                    raise InvalidChoiceError(node.id, f"missing score {rule.condition!r}")
                continue

            score_name, operator, threshold_text = match.groups()
            if score_name not in eval_scores:
                raise InvalidChoiceError(node.id, f"missing score {score_name!r}")
            score = eval_scores[score_name]
            threshold = float(threshold_text)
            comparisons = {
                ">=": score >= threshold,
                "<=": score <= threshold,
                "==": score == threshold,
                "!=": score != threshold,
                ">": score > threshold,
                "<": score < threshold,
            }
            if comparisons[operator]:
                return rule.next_node_id

        if default_target is not None:
            return default_target
        raise InvalidChoiceError(node.id, "no questionnaire rule matched")

    @staticmethod
    def _resolve_questionnaire_options(
        node: QuestionnaireEvalNode,
        answer: str | None,
        eval_scores: dict[str, float] | None,
    ) -> str:
        """Resolve questionnaire options using answer or scores described by labels."""
        options = node.options
        if options is None or node.question_text is None:
            raise InvalidChoiceError(node.id, "invalid questionnaire definition")
        if answer is not None:
            for option in options:
                if option.value == answer:
                    return option.next_node_id
            raise InvalidChoiceError(node.id, answer)
        if eval_scores is None:
            raise InvalidChoiceError(node.id, "missing evaluation scores")

        physical_match = re.search(r"physical activity score above (\d+)", node.question_text)
        work_match = re.search(r"work score above (\d+)", node.question_text)
        if physical_match is not None and work_match is not None:
            if len(options) < 2:
                raise InvalidChoiceError(node.id, "questionnaire requires two result options")
            for score_name in ("fabq_pa", "fabq_w"):
                if score_name not in eval_scores:
                    raise InvalidChoiceError(node.id, f"missing score {score_name!r}")
            is_high = (
                eval_scores["fabq_pa"] > float(physical_match.group(1))
                or eval_scores["fabq_w"] > float(work_match.group(1))
            )
            selected_option = options[0] if is_high else options[1]
            return selected_option.next_node_id

        if "score" not in eval_scores:
            raise InvalidChoiceError(node.id, "missing score 'score'")
        score = eval_scores["score"]
        for option in options:
            below_match = re.search(r"score below (\d+(?:\.\d+)?)", option.label)
            above_match = re.search(r"score above (\d+(?:\.\d+)?)", option.label)
            range_match = re.search(
                r"score (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?)", option.label
            )
            if below_match is not None and score < float(below_match.group(1)):
                return option.next_node_id
            if above_match is not None and score > float(above_match.group(1)):
                return option.next_node_id
            if range_match is not None and float(range_match.group(1)) <= score <= float(
                range_match.group(2)
            ):
                return option.next_node_id
        raise InvalidChoiceError(node.id, f"score {score}")

    def _validate_graph(self) -> None:
        for layer_id, layer in self._layers.items():
            for node in layer.nodes.values():
                targets: list[str] = []
                choices: list[str] = []
                if isinstance(node, ScreeningNode):
                    targets = [node.default_next_node_id, *(flag.next_node_id for flag in node.red_flags)]
                    choices = [flag.id for flag in node.red_flags]
                elif isinstance(node, BodyMapNode):
                    targets = [item.next_node_id for item in node.hotspots]
                    choices = [item.value for item in node.hotspots]
                elif isinstance(node, PatientProfileNode):
                    targets = [node.next_node_id]
                    choices = [field.key for field in node.fields]
                elif isinstance(node, (QuestionNode, SelfTestNode)):
                    targets = [option.next_node_id for option in node.options]
                    choices = [option.value for option in node.options]
                elif isinstance(node, (RouterNode, QuestionnaireEvalNode)):
                    targets = [rule.next_node_id for rule in node.rules or ()]
                    targets += [option.next_node_id for option in node.options or ()]
                    choices = [rule.condition for rule in node.rules or ()]
                    if len({option.value for option in node.options or ()}) != len(node.options or ()):
                        raise InvalidTreeError(f"Node {node.id!r} has duplicate choices")
                    if isinstance(node, RouterNode):
                        for rule in node.rules:
                            self._evaluate_condition(rule.condition, {})
                elif isinstance(node, DiagnosisNode) and node.handoff:
                    target = node.handoff.next_node_id
                    if target not in self._nodes or self._node_layers[target] != node.handoff.next_layer:
                        raise InvalidTreeError(f"Node {node.id!r} has invalid handoff {target!r}")
                    allowed = {
                        "0": {"1", "elbow_1", "wrist_1", "neck_1", "upper_back_1"},
                        "1": {"2"}, "2": {"3"}, "3": {"4"},
                        "elbow_1": {"elbow_3"}, "elbow_3": {"elbow_4"},
                        "neck_1": {"neck_2"}, "neck_2": {"neck_3"}, "neck_3": {"neck_4"},
                        "upper_back_1": {"upper_back_2"},
                        "upper_back_2": {"upper_back_3"},
                        "upper_back_3": {"upper_back_4"},
                        "wrist_1": {"wrist_3"}, "wrist_3": {"wrist_4"},
                    }
                    if node.handoff.next_layer not in allowed.get(layer_id, set()):
                        raise InvalidTreeError(f"Node {node.id!r} handoff skips a layer")
                if len(choices) != len(set(choices)):
                    raise InvalidTreeError(f"Node {node.id!r} has duplicate choices")
                for target in targets:
                    if target not in self._nodes:
                        raise InvalidTreeError(f"Node {node.id!r} references missing node {target!r}")
                    if self._node_layers[target] != layer_id:
                        raise InvalidTreeError(f"Node {node.id!r} crosses layers without a handoff")

def evaluate_step(
    tree: DecisionTree,
    current_node_id: str,
    answer: str | None = None,
    fabq_answers: dict[int, int] | None = None,
    quickdash_answers: dict[int, int] | None = None,
    session_state: dict[str, str | list[str] | bool] | None = None,
    profile: dict[str, str | list[str]] | None = None,
    selected_red_flags: list[str] | None = None,
) -> Node | None:
    """Evaluate a step and automatically follow context routing nodes."""
    node = tree.get_node(current_node_id)
    scores: dict[str, float] | None = None
    if isinstance(node, QuestionnaireEvalNode) and (fabq_answers is not None or quickdash_answers is not None):
        questionnaire_id = (node.questionnaire_id or "").upper()
        if fabq_answers is not None and quickdash_answers is None and questionnaire_id in ("", "FABQ"):
            scores = calculate_fabq_scores(fabq_answers)
        elif quickdash_answers is not None and fabq_answers is None and questionnaire_id in ("", "QUICKDASH"):
            scores = calculate_quickdash_score(quickdash_answers)
        else:
            raise InvalidChoiceError(node.id, "incorrect questionnaire answers")
    next_node = tree.get_next_node(current_node_id, answer, scores, profile, selected_red_flags, session_state)
    seen: set[str] = set()
    while isinstance(next_node, RouterNode) or (
        isinstance(next_node, DiagnosisNode)
        and next_node.id in SILENT_HANDOFFS
        and next_node.handoff is not None
    ):
        if next_node.id in seen:
            raise InvalidTreeError("Context routing cycle")
        seen.add(next_node.id)
        routed = tree.get_next_node(next_node.id, patient_context=session_state)
        if routed is None:
            break
        next_node = routed
    return next_node
