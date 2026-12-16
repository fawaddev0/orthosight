import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { ExerciseList } from "./ExerciseList";

test("displays a named movement", () => {
  render(<ExerciseList exercises={["Pendulum"]} />);
  expect(screen.getByRole("heading", {name: "Pendulum"})).toBeInTheDocument();
});
