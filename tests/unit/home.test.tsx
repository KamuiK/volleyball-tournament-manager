import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { load } = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/src/tournament/public-data", () => ({ tryLoadPublicSnapshot: load }));

import HomePage from "@/app/(home)/page";
import HomeLoading from "@/app/(home)/loading";

const snapshot = (stage: string, data: object) => ({ checkedAt: new Date().toISOString(), tournament: { name: "Summer Cup", stage }, data });
const result = { group: "Group A", roundNumber: 2, homeTeamName: "Alpine", awayTeamName: "Bears", sets: [{ homePoints: 21, awayPoints: 0 }, { homePoints: 21, awayPoints: 0 }], forfeit: true, courtName: null };

describe("public home", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("names the tournament and stage and links every public page in one order", async () => {
    load.mockResolvedValue(snapshot("groups", { games: [], recentResults: [], placements: null }));
    render(await HomePage());
    expect(load).toHaveBeenCalledExactlyOnceWith("home");
    expect(screen.getByRole("heading", { level: 1, name: "Volleyball Tournament Manager" })).toBeInTheDocument();
    expect(screen.getByText("Summer Cup")).toBeInTheDocument();
    expect(screen.getByText("Group stage")).toBeInTheDocument();
    const links = within(screen.getByRole("navigation", { name: "Tournament pages" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/", "/groups", "/matches", "/upcoming", "/standings", "/bracket"]);
    expect(links.filter((link) => link.hasAttribute("aria-current")).map((link) => link.textContent)).toEqual(["Home"]);
    expect(screen.getByText("No games are assigned to a court right now.")).toBeInTheDocument();
    expect(screen.getByText("No results yet.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Placements" })).not.toBeInTheDocument();
  });

  it("shows upcoming games, the latest results, and the final placements", async () => {
    load.mockResolvedValue(snapshot("finalized", {
      games: [{ homeTeamName: "Comets", awayTeamName: "Drift", group: "Final", roundNumber: null, courtName: "Court 1" }],
      recentResults: [result],
      placements: { finalized: true, thirdPlaceEnabled: true, rows: [{ place: 1, joint: false, teamName: "Comets" }], differences: null }
    }));
    render(await HomePage());
    expect(within(screen.getByRole("list", { name: "Upcoming games" })).getByRole("listitem")).toHaveTextContent("Court 1Comets vs DriftFinal");
    expect(within(screen.getByRole("list", { name: "Latest results" })).getByRole("listitem")).toHaveTextContent("Alpine vs Bears2–0 (21–0, 21–0) ForfeitGroup A, Round 2");
    expect(screen.getByRole("list", { name: "Placements" })).toHaveTextContent("1st placeComets");
    expect(screen.getByText(/automatic checks have stopped/)).toBeInTheDocument();
  });

  it("stays usable while loading and when loading fails", async () => {
    const { unmount } = render(<HomeLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    unmount();
    load.mockResolvedValue(null);
    render(await HomePage());
    expect(screen.getByRole("heading", { level: 1, name: "Volleyball Tournament Manager" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded. Use Refresh to try again.");
    expect(screen.getByText("Not loaded yet")).toBeInTheDocument();
  });
});
