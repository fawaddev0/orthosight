import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { RegionPicker } from "./body-map/RegionPicker";
import { ShoulderPicker } from "./ShoulderPicker";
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

test("body map has one tab stop per group and arrow keys change the anatomical side", () => {
  const node = cases.cases[0]!.response.node as Extract<Node, { type: "body_map" }>;
  render(<RegionPicker node={node} disabled={false} onSelect={vi.fn()} />);
  const group = screen.getByRole("radiogroup", { name: "Pain location" });
  expect(group.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  const left = screen.getByRole("radio", { name: "left shoulder" });
  const right = screen.getByRole("radio", { name: "right shoulder" });
  expect(left.closest(".body-figure")).toBeInTheDocument();
  left.focus();
  fireEvent.keyDown(left, { key: "ArrowLeft" });
  expect(right).toHaveFocus();
  expect(right).toHaveAttribute("aria-checked", "true");
  expect(group.querySelectorAll('[aria-checked="true"]')).toHaveLength(1);
});

test("front and back markers share one selection and retain the patient's side", () => {
  const node = {
    ...cases.cases[0]!.response.node,
    hotspots: ["shoulder", "upper_back"].map(value => ({
      value, label: value, svgRegionId: value, enabled: true, nextNodeId: "0110",
    })),
  } as Extract<Node, { type: "body_map" }>;
  const select = vi.fn();
  render(<RegionPicker node={node} disabled={false} onSelect={select} />);
  const front = screen.getByRole("radio", { name: "right shoulder" });
  const rear = screen.getByRole("radio", { name: "right shoulder, back view" });
  fireEvent.click(front);
  fireEvent.keyDown(rear, { key: " " });
  expect(front).toHaveAttribute("aria-checked", "false");
  expect(rear).toHaveAttribute("aria-checked", "true");
  expect(rear).toHaveAttribute("tabindex", "0");
  expect(screen.queryByText(/from the list/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(select).toHaveBeenCalledWith("shoulder", "male", "right");
});

test("all neck detail choices work without a neck zoom SVG", () => {
  const select = vi.fn();
  const options = [
    ["back_neck", "Back of neck"],
    ["side_neck", "Side of neck"],
    ["neck_arm", "Pain into arm or hand"],
    ["neck_head", "Neck pain with headache"],
    ["unclear_neck", "Another area or unsure"],
  ] as const;
  render(<ShoulderPicker disabled={false} locale="en" onSelect={select} node={{
    id: "0140", type: "body_map", title: "Where is your neck pain?",
    media: { asset: "assets/body_map_full.svg" }, saveTo: "painSubRegion",
    hotspots: options.map(([value, label]) => ({
      value, label, svgRegionId: `neck_${value}`, nextNodeId: "0200_neck",
    })),
  }} />);
  for (const [value, label] of options) {
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(select).toHaveBeenLastCalledWith(value);
  }
});
