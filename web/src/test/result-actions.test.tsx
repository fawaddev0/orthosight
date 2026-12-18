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
