import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import OrganizerLoading from "@/app/organizer/loading";

describe("organizer setup loading state", () => {
  it("shows loading pills for team and court rows while setup is fetched", () => {
    render(<OrganizerLoading />);
    expect(screen.getByRole("heading", { name: "Loading tournament setup" })).toBeInTheDocument();
    expect(screen.getAllByText("Loading…").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByLabelText("Readiness loading")).toBeInTheDocument();
  });
});
