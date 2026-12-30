import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { load, trySnapshot, requireOrganizer } = vi.hoisted(() => ({ load: vi.fn(), trySnapshot: vi.fn(), requireOrganizer: vi.fn() }));
vi.mock("@/src/tournament/public-data", () => ({ tryLoadPublicSnapshot: trySnapshot }));
vi.mock("@/src/tournament/group-matches", () => ({ loadGroupMatches: load }));
vi.mock("@/src/tournament/court-assignments", () => ({ releaseMatchAssignment: vi.fn() }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: vi.fn() }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer }));

import StandingsPage, { dynamic } from "@/app/standings/page";
import StandingsLoading from "@/app/standings/loading";
import { loadPublicStandings } from "@/src/tournament/group-results";

const row = (teamName: string, rank: number, tied = false, byLot = false) => ({ teamId: `secret-${teamName}`, teamName, rank, tied, byLot, played: 1, wins: 0, draws: 1, losses: 0, pointsFor: 36, pointsAgainst: 36, difference: 0, tablePoints: 1 });
const data = {
  tournament: { id: "secret-tournament", name: "Summer Cup", currentStage: "groups" },
  rounds: [{ roundNumber: 2, matches: [
    { id: "secret-1", group: "Group A", homeTeamName: "Alpine", awayTeamName: "Bears", resultType: "normal", sets: [{ homePoints: 21, awayPoints: 15 }, { homePoints: 15, awayPoints: 21 }] },
    { id: "secret-2", group: "Group A", homeTeamName: "Alpine", awayTeamName: "Eagles", resultType: "unplayed", sets: null }
  ] }],
  standings: [
    { group: "Group A", provisional: true, rows: [row("Alpine", 1, true), row("Bears", 1, true)] },
    { group: "Group B", provisional: true, rows: [] }
  ]
};

describe("public standings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    trySnapshot.mockImplementation(async (section) => {
      expect(section).toBe("standings");
      const standings = await loadPublicStandings();
      return { checkedAt: new Date().toISOString(), tournament: standings && { name: "Summer Cup", stage: "groups" }, data: standings };
    });
  });
  afterEach(cleanup);

  it("shows standings and completed results without login, controls, or internal IDs", async () => {
    load.mockResolvedValue(data);
    expect(JSON.stringify(await loadPublicStandings())).not.toContain("secret");
    render(await StandingsPage());
    expect(dynamic).toBe("force-dynamic");
    expect(requireOrganizer).not.toHaveBeenCalled();
    const groupA = screen.getByRole("region", { name: "Group A" });
    expect(within(groupA).getByText("Provisional")).toBeInTheDocument();
    expect(within(groupA).getAllByRole("row")).toHaveLength(3);
    expect(within(groupA).getByText(/Teams sharing a rank/)).toBeInTheDocument();
    const results = within(screen.getByRole("list", { name: "Group A results" })).getAllByRole("listitem");
    expect(results).toHaveLength(1);
    expect(results[0]).toHaveTextContent("Alpine vs Bears1–1 (21–15, 15–21)Round 2");
    expect(within(screen.getByRole("region", { name: "Group B" })).getByText(/No results yet/)).toBeInTheDocument();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Refresh"]);
  });

  it("shows ranks decided by drawing lots", async () => {
    load.mockResolvedValue({ ...data, standings: [{ group: "Group A", provisional: false, rows: [row("Bears", 1, false, true), row("Alpine", 2, false, true)] }] });
    render(await StandingsPage());
    expect(screen.getByRole("row", { name: /Bears/ })).toHaveTextContent("1* decided by drawing lots");
    expect(screen.getByText("* Order decided by drawing lots.")).toBeInTheDocument();
    expect(screen.queryByText(/Teams sharing a rank/)).not.toBeInTheDocument();
  });

  it("explains a missing tournament and a group stage that has not started", async () => {
    load.mockResolvedValueOnce(null);
    const { rerender } = render(await StandingsPage());
    expect(screen.getByText("There is no current tournament.")).toBeInTheDocument();
    load.mockResolvedValueOnce({ ...data, tournament: { ...data.tournament, currentStage: "setup" } });
    expect((await loadPublicStandings())?.groups).toEqual([]);
    load.mockResolvedValueOnce({ ...data, tournament: { ...data.tournament, currentStage: "setup" } });
    rerender(await StandingsPage());
    expect(screen.getByText("The group stage has not started yet.")).toBeInTheDocument();
  });

  it("has loading and error states", async () => {
    trySnapshot.mockResolvedValue(null);
    const { unmount } = render(<StandingsLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    unmount();
    render(await StandingsPage());
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded.");
  });
});
