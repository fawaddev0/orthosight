import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { ExerciseList } from "./ExerciseList";

test("displays a named movement with dosage and precautions", () => {
  render(<ExerciseList exercises={[{name: "Pendulum", reps: "8 to 12", sets: 2, dosage: "daily", precautions: ["Avoid pain"], source_section_id: "s1", evidence_quote: "Pendulum"}]} />);
  expect(screen.getByRole("heading", {name: "Pendulum"})).toBeInTheDocument();
  expect(screen.getByText("2 sets · 8 to 12 reps · daily")).toBeInTheDocument();
  expect(screen.getByText("Avoid pain")).toBeInTheDocument();
});
