import type { Node } from "../../api/contracts";
import type { Step } from "../../storage/repository";

export function assessmentLayer(node: Node): number {
  if (node.id.startsWith("0")) return 0;
  const upperBackLayer = /^UB([1-4])/.exec(node.id);
  if (upperBackLayer) return Number(upperBackLayer[1]);
  const numericId = Number(node.id.replace(/^[A-Za-z]+/, ""));
  return Number.isFinite(numericId) ? Math.min(4, Math.max(1, Math.floor(numericId / 1000))) : 0;
}

export function assessmentProgress(node: Node, history: Step[], ratings: Record<number, number> = {}): { layer: number; fraction: number } {
  const layer = assessmentLayer(node);
  const answered = history.filter((step) =>
    assessmentLayer(step.node) === layer && step.node.type !== "diagnosis" && step.node.type !== "info" && step.request !== undefined,
  ).length;
  // Branches have different lengths, so use a gradual estimate until the next layer is reached.
  const questionnaireSize = node.type === "questionnaire_eval" ? (node.questionnaireId?.toUpperCase() === "FABQ" || (!node.questionnaireId && Number(node.id) < 4000) ? 16 : 11) : 0;
  const partial = questionnaireSize ? Math.min(1, Object.keys(ratings).length / questionnaireSize) : 0;
  const completed = answered + partial;
  return { layer, fraction: completed / (completed + 4) };
}
