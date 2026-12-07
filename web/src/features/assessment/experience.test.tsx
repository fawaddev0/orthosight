import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { RegionPicker } from "./body-map/RegionPicker";
import { Movement } from "./Movement";
import { movementImages } from "./illustrations";
import cases from "../../test/fixtures/decision-cases.json";
import type { Node } from "../../api/contracts";
test("picker requires explicit choice and carries anatomical side and figure sex", () => {
  const node = cases.cases[0]!.response.node as Extract<
    Node,
    {
      type: "body_map";
    }
  >;
  const select = vi.fn();
  render(<RegionPicker node={node} disabled={false} onSelect={select} />);
  expect(
    screen.getByRole("button", {
      name: "Continue",
    }),
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole("radio", {
      name: "Female",
    }),
  );
  fireEvent.click(
    screen.getByRole("radio", {
      name: "left shoulder",
    }),
  );
  expect(select).not.toHaveBeenCalled();
  expect(screen.getByText("Left Shoulder selected.")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Continue",
    }),
  );
  expect(select).toHaveBeenCalledWith("shoulder", "female", "left");
});
test("movement uses exact mobile mappings and unknown instructions have no substitute", () => {
  expect(movementImages.size).toBe(32);
  const { rerender } = render(
    <Movement alt="Sustained Elbow Flexion Nerve Check" />,
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "/assets/elbow/elbow-flexion-nerve.jpg",
  );
  rerender(<Movement alt="unmapped" />);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

test.each(["male", "female"] as const)(
  "all six %s anatomical markers remain keyboard-selectable and report correct sides",
  (sex) => {
    const node = {
      ...cases.cases[0]!.response.node,
      hotspots: ["shoulder", "elbow", "wrist"].map((value) => ({
        value,
        label: value,
        svgRegionId: value,
        enabled: true,
        nextNodeId: "0110",
      })),
    } as Extract<Node, { type: "body_map" }>;
    const select = vi.fn();
    const { unmount } = render(
      <RegionPicker node={node} disabled={false} onSelect={select} />,
    );
    fireEvent.click(
      screen.getByRole("radio", { name: sex === "male" ? "Male" : "Female" }),
    );
    for (const region of ["shoulder", "elbow", "wrist"])
      for (const side of ["left", "right"]) {
        fireEvent.keyDown(
          screen.getByRole("radio", { name: `${side} ${region}` }),
          { key: "Enter" },
        );
        expect(
          screen.getByText(
            `${side === "left" ? "Left" : "Right"} ${region} selected.`,
          ),
        ).toBeInTheDocument();
      }
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(select).toHaveBeenCalledWith("wrist", sex, "right");
    unmount();
  },
);
