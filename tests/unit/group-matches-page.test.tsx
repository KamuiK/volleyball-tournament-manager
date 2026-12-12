import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireOrganizer, mockLoadGroupMatches } = vi.hoisted(() => ({
  mockRequireOrganizer: vi.fn(),
  mockLoadGroupMatches: vi.fn()
}));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer: mockRequireOrganizer }));
vi.mock("@/src/tournament/group-matches", () => ({ loadGroupMatches: mockLoadGroupMatches }));
vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));

import OrganizerGroupMatchesPage, { dynamic } from "@/app/organizer/group-matches/page";
import OrganizerGroupMatchesLoading from "@/app/organizer/group-matches/loading";

describe("organizer group matches route", () => {
  afterEach(cleanup);

  beforeEach(() => {
    mockRequireOrganizer.mockReset();
    mockLoadGroupMatches.mockReset();
  });

  it("is dynamic and checks organizer authorization before loading persisted matches", async () => {
    mockLoadGroupMatches.mockResolvedValue(null);
    const page = await OrganizerGroupMatchesPage();
    expect(dynamic).toBe("force-dynamic");
    expect(mockRequireOrganizer).toHaveBeenCalledOnce();
    expect(mockLoadGroupMatches).toHaveBeenCalledOnce();
    render(page);
    expect(screen.getByRole("heading", { name: "No current tournament" })).toBeInTheDocument();
  });

  it("shows a loading state while saved matches are retrieved", () => {
    render(<OrganizerGroupMatchesLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading saved matches…")).toBeInTheDocument();
  });
});
