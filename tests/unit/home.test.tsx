import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import Home from "@/app/page";

test("renders the application name and purpose", () => {
  render(<Home />);

  expect(
    screen.getByRole("heading", { level: 1, name: "Volleyball Tournament Manager" })
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Manage teams, courts, results, standings/i)
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Upcoming games" })).toHaveAttribute("href", "/upcoming");
  expect(screen.getByRole("link", { name: "Group standings and results" })).toHaveAttribute("href", "/standings");
  expect(screen.getByRole("link", { name: "Knockout bracket" })).toHaveAttribute("href", "/bracket");
});
