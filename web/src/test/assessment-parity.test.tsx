import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import cases from "./fixtures/all-nodes.json";
import { parseDecisionResponse } from "../api/validation";
import { isConditionResult } from "../features/assessment/ResultStep";
import { NodeScreen } from "../features/assessment/NodeScreen";
import { AssessmentButton } from "../features/assessment/AssessmentButton";
import type { Button } from "../features/assessment/screen-contract";
import { emptyDraft } from "../storage/repository";
import { movementImages } from "../features/assessment/illustrations";
const button: Button = (
  label,
  onClick,
  selected,
  disabled,
  role,
  primary,
  back,
) => (
  <AssessmentButton
    onClick={onClick}
    selected={selected}
    disabled={disabled}
    role={role}
    primary={primary}
    back={back}
  >
    {label}
  </AssessmentButton>
);
test.each(
  cases.cases.map((item) => [item.request.nodeId, item.response] as const),
)("renders actual API node %s with mobile content", (_id, response) => {
  const { node } = parseDecisionResponse(response);
  render(
    <NodeScreen
      node={node}
      draft={emptyDraft()}
      plan={null}
      busy={false}
      error={null}
      hasHistory={true}
      setDraft={vi.fn()}
      submit={vi.fn()}
      restart={vi.fn()}
      back={vi.fn()}
      loadPlan={vi.fn()}
      button={button}
    />,
  );
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  if (node.type === "question" || node.type === "self_test") {
    expect(screen.getByText(node.questionText)).toBeInTheDocument();
    for (const option of node.options)
      expect(
        screen.getByRole("button", { name: option.label }),
      ).toBeInTheDocument();
    const image =
      node.type === "self_test" && node.media?.alt
        ? movementImages.get(node.media.alt)
        : undefined;
    if (image) expect(screen.getByRole("img")).toHaveAttribute("src", image);
    else expect(screen.queryByRole("img")).not.toBeInTheDocument();
  }
  if (node.type === "diagnosis" && !isConditionResult(node))
    expect(screen.getByText(node.primaryDiagnosis, { selector: "p" })).toBeInTheDocument();
  if (node.type === "screening")
    for (const flag of node.redFlags)
      expect(
        screen.getByRole("checkbox", { name: flag.text }),
      ).toBeInTheDocument();
  if (
    (node.type === "router" || node.type === "context_eval") &&
    !node.options?.length
  )
    expect(
      screen.getByText("This step is unavailable. Please restart."),
    ).toBeInTheDocument();
});
