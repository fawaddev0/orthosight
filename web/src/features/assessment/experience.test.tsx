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
  const alt = "Person gently pressing the inner elbow and resisting a wrist curl with the opposite hand";
  const asset = "/assets/elbow/inner-elbow-wrist-curl.jpg";
  expect(movementImages.get(alt)).toBe(asset);
  const { rerender } = render(
    <Movement alt={alt} />,
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    asset,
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

test("neck marker is side neutral and supports keyboard selection", () => {
  const node = {
    ...cases.cases[0]!.response.node,
    hotspots: [{ value: "neck", label: "Neck", svgRegionId: "region_neck", enabled: true, nextNodeId: "0140" }],
  } as Extract<Node, { type: "body_map" }>;
  const select = vi.fn();
  const { rerender } = render(<RegionPicker node={node} disabled={false} onSelect={select} />);
  fireEvent.keyDown(screen.getByRole("radio", { name: "neck" }), { key: "Enter" });
  expect(screen.getByText("Neck selected.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(select).toHaveBeenCalledWith("neck", "male", undefined);
  rerender(<RegionPicker node={{ ...node, hotspots: [{ ...node.hotspots[0]!, enabled: false }] }} disabled={false} onSelect={select} />);
  expect(screen.queryByRole("radio", { name: /neck/i })).not.toBeInTheDocument();
});
