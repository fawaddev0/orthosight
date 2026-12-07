import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Plan } from "../../api/contracts";
import { ExerciseList } from "./ExerciseList";

const exercise: Plan["exercises"][number] = {
  name: "Pendulum",
  reps: 10,
  sets: 2,
  instructions: "",
  source_section_id: "section-1",
  source_book: "AAOS",
  source_page_start: 2,
  source_page_end: 2,
  evidence_quote: "Pendulum: 2 sets of 10 repetitions.",
};

test("each exercise appears as a playlist row with dosage and play button", () => {
  render(<ExerciseList exercises={[exercise]} />);
  const row = screen.getByRole("listitem", { name: "Pendulum" });
  expect(within(row).getByRole("heading", { name: "Pendulum" })).toBeInTheDocument();
  expect(within(row).getByText("10 reps · 2 sets")).toBeInTheDocument();
  expect(within(row).getByRole("button", { name: "Play Pendulum" })).toBeInTheDocument();
});

test("missing dosage stays unspecified", () => {
  render(<ExerciseList exercises={[{ ...exercise, sets: null, reps: null }]} />);
  expect(screen.getByText("Reps not specified · Sets not specified")).toBeInTheDocument();
});

test("singular dosage uses singular labels", () => {
  render(<ExerciseList exercises={[{ ...exercise, sets: 1, reps: 1 }]} />);
  expect(screen.getByText("1 rep · 1 set")).toBeInTheDocument();
});
