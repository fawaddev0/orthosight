import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import cases from "./fixtures/all-nodes.json";
import { parseDecisionResponse } from "../api/validation";
import { NodeScreen } from "../features/assessment/NodeScreen";
import { canGeneratePlan } from "../features/assessment/ResultStep";
import { emptyDraft } from "../storage/repository";

test("diagnosis allows going back and retrying failed recommendations", () => {
  const node = cases.cases.map(({ response }) => parseDecisionResponse(response).node)
    .find((item) => item.type === "diagnosis" && canGeneratePlan(item));
  if (!node) throw new Error("Missing diagnosis fixture");
  const back = vi.fn();
  const loadPlan = vi.fn();
  render(<NodeScreen node={node} draft={emptyDraft()} plan={null} busy={false}
    error="Recommendations failed" hasHistory setDraft={vi.fn()} submit={vi.fn()}
    restart={vi.fn()} back={back} loadPlan={loadPlan}
    button={(label, onClick) => <button onClick={onClick}>{label}</button>} />);
  const backButton = screen.getByRole("button", { name: "Back" });
  expect(backButton.parentElement).toHaveClass("assessment-action-bar");
  fireEvent.click(backButton);
  fireEvent.click(screen.getByRole("button", { name: "Retry recommendations" }));
  expect(back).toHaveBeenCalledOnce();
  expect(loadPlan).toHaveBeenCalledOnce();
});

test.each([
  ["E4810", true],
  ["E4820", true],
  ["E4830", false],
  ["E4920", false],
  ["W4820", true],
  ["W4850", true],
  ["W4851", true],
  ["W4852", true],
  ["W4853", true],
  ["W4854", true],
  ["W4855", true],
  ["W4830", false],
  ["W4857", false],
  ["W4920", false],
  ["W4930", false],
  ["3910", false],
  ["3960", false],
  ["E3910", false],
  ["E3970", false],
  ["E312", false],
  ["E502", false],
  ["E503", false],
])("shows the written assessment plan for %s", (id, offersPlan) => {
  const recorded = cases.cases.find(({ request }) => request.nodeId === id);
  const node = parseDecisionResponse(recorded?.response).node;
  if (node.type !== "diagnosis") {
    throw new Error("Missing complete result fixture");
  }
  const loadPlan = vi.fn();
  render(<NodeScreen node={node} draft={emptyDraft()} plan={null} busy={false}
    error={null} hasHistory setDraft={vi.fn()} submit={vi.fn()}
    restart={vi.fn()} back={vi.fn()} loadPlan={loadPlan}
    button={(label, onClick) => <button onClick={onClick}>{label}</button>} />);
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  const isCondition = offersPlan || ["E4830", "W4830", "3910", "3960", "E3910", "E3970", "E312", "E502", "E503"].includes(id);
  if (isCondition) expect(screen.queryByText(node.primaryDiagnosis)).not.toBeInTheDocument();
  else expect(screen.queryByText(node.primaryDiagnosis)).toBeInTheDocument();
  for (const instruction of node.nextSteps ?? []) {
    const guidance = screen.queryByText(`✓ ${instruction}`);
    if (isCondition) expect(guidance).not.toBeInTheDocument();
    else expect(guidance).toBeInTheDocument();
  }
  const action = screen.queryByRole("button", { name: "Generate rehabilitation plan" });
  expect(Boolean(action)).toBe(offersPlan);
  if (action) {
    fireEvent.click(action);
    expect(loadPlan).toHaveBeenCalledOnce();
  }
});
