import { expect, test } from "vitest";
import { assessmentLayer, assessmentProgress } from "./progress";
import type { Node } from "../../api/contracts";
import type { Step } from "../../storage/repository";

const question = (id: string): Node => ({ id, type: "question", title: "Question", questionText: "Question?", options: [] });
const answered = (id: string): Step => ({ node: question(id), context: {}, answers: [], questionnaires: [], request: { value: "yes" } });

test("progress increases with each answer and resets within each layer", () => {
  expect(assessmentLayer(question("0100"))).toBe(0);
  expect(assessmentLayer(question("E100"))).toBe(1);
  expect(assessmentLayer(question("2000"))).toBe(2);
  expect(assessmentLayer(question("E3000"))).toBe(3);
  const node = question("E3250");
  const first = assessmentProgress(node, [answered("E3000")]);
  const second = assessmentProgress(node, [answered("E3000"), answered("E3100")]);
  expect(first.fraction).toBeGreaterThan(0);
  expect(second.fraction).toBeGreaterThan(first.fraction);
  expect(assessmentProgress(question("E4110"), [answered("E3100")])).toEqual({ layer: 4, fraction: 0 });
});

test("upper-back progress follows the four regional layers", () => {
  expect(["0200_upper_back", "UB100", "UB200", "UB300", "UB400"].map(id => assessmentLayer(question(id)))).toEqual([0, 1, 2, 3, 4]);
});
