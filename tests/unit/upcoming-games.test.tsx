import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { load, requireOrganizer } = vi.hoisted(() => ({ load: vi.fn(), requireOrganizer: vi.fn() }));
vi.mock("@/src/tournament/public-data", () => ({ tryLoadPublicSnapshot: load }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer }));

import UpcomingGamesPage, { dynamic } from "@/app/upcoming/page";
import UpcomingGamesLoading from "@/app/upcoming/loading";

const snapshot = (data: object | null) => ({ checkedAt: new Date().toISOString(), tournament: data && { name: "Summer Cup", stage: "groups" }, data });

describe("public upcoming games", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("lists teams, group, round, and court without login or controls", async () => {
    load.mockResolvedValue(snapshot({ tournamentName: "Summer Cup", games: [
      { homeTeamName: "Alpine", awayTeamName: "Bears", group: "Group A", roundNumber: 1, courtName: "Court 1" },
      { homeTeamName: "Comets", awayTeamName: "Drift", group: "Group B", roundNumber: 2, courtName: "Court 2" },
      { homeTeamName: "Eagles", awayTeamName: "Falcons", group: "Semifinal", roundNumber: null, courtName: "Court 3" }
    ] }));
    render(await UpcomingGamesPage());
    expect(dynamic).toBe("force-dynamic");
    expect(requireOrganizer).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1, name: "Upcoming games" })).toBeInTheDocument();
    expect(screen.getByText("Summer Cup")).toBeInTheDocument();
    const games = within(screen.getByRole("list", { name: "Upcoming games" })).getAllByRole("listitem");
    expect(games).toHaveLength(3);
    expect(games[0]).toHaveTextContent("Court 1Alpine vs BearsGroup A, Round 1");
    expect(games[1]).toHaveTextContent("Court 2Comets vs DriftGroup B, Round 2");
    expect(games[2]).toHaveTextContent(/Court 3Eagles vs FalconsSemifinal$/);
    expect(load).toHaveBeenCalledExactlyOnceWith("upcoming");
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Refresh"]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("explains when nothing is assigned or no tournament exists", async () => {
    load.mockResolvedValueOnce(snapshot({ tournamentName: "Summer Cup", games: [] }));
    const { rerender } = render(await UpcomingGamesPage());
    expect(screen.getByText(/No games are assigned to a court right now/)).toBeInTheDocument();
    load.mockResolvedValueOnce(snapshot(null));
    rerender(await UpcomingGamesPage());
    expect(screen.getByText("There is no current tournament.")).toBeInTheDocument();
  });

  it("has loading and error states", async () => {
    load.mockResolvedValue(null);
    const { unmount } = render(<UpcomingGamesLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    unmount();
    render(await UpcomingGamesPage());
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded.");
  });
});
