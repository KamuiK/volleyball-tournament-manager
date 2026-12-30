import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { load, requireOrganizer } = vi.hoisted(() => ({ load: vi.fn(), requireOrganizer: vi.fn() }));
vi.mock("@/src/tournament/upcoming-games", () => ({ loadUpcomingGames: load }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer }));

import UpcomingGamesPage, { dynamic } from "@/app/upcoming/page";
import UpcomingGamesError from "@/app/upcoming/error";
import UpcomingGamesLoading from "@/app/upcoming/loading";

describe("public upcoming games", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("lists teams, group, round, and court without login or controls", async () => {
    load.mockResolvedValue({ tournamentName: "Summer Cup", games: [
      { homeTeamName: "Alpine", awayTeamName: "Bears", group: "Group A", roundNumber: 1, courtName: "Court 1" },
      { homeTeamName: "Comets", awayTeamName: "Drift", group: "Group B", roundNumber: 2, courtName: "Court 2" },
      { homeTeamName: "Eagles", awayTeamName: "Falcons", group: "Semifinal", roundNumber: null, courtName: "Court 3" }
    ] });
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
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("explains when nothing is assigned or no tournament exists", async () => {
    load.mockResolvedValueOnce({ tournamentName: "Summer Cup", games: [] });
    const { rerender } = render(await UpcomingGamesPage());
    expect(screen.getByText(/No games are assigned to a court right now/)).toBeInTheDocument();
    load.mockResolvedValueOnce(null);
    rerender(await UpcomingGamesPage());
    expect(screen.getByText("There is no current tournament.")).toBeInTheDocument();
  });

  it("has loading and error states", () => {
    const { rerender } = render(<UpcomingGamesLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    rerender(<UpcomingGamesError />);
    expect(screen.getByRole("alert")).toHaveTextContent("Upcoming games could not be loaded.");
  });
});
