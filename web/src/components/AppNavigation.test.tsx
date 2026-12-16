import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { AppNavigation } from "./AppNavigation";

test("navigation exposes current route and closes its menu on escape and selection", () => {
  const navigate = vi.fn();
  render(<AppNavigation page="dashboard" onNavigate={navigate} onLogout={vi.fn()} />);
  const menu = screen.getByRole("button", { name: "Menu" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  fireEvent.click(menu);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(menu, { key: "Escape" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveFocus();
  fireEvent.click(menu);
  fireEvent.click(screen.getByRole("link", { name: "Start assessment" }));
  expect(navigate).toHaveBeenCalledWith("assessment");
  expect(menu).toHaveAttribute("aria-expanded", "false");
});
