import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, groupMatches, knockout, bracket, upcoming } = vi.hoisted(() => ({ transaction: vi.fn(), groupMatches: vi.fn(), knockout: vi.fn(), bracket: vi.fn(), upcoming: vi.fn() }));
vi.mock("@/src/db", () => ({ db: {}, readSnapshot: transaction }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: vi.fn() }));
vi.mock("@/src/tournament/group-matches", () => ({ loadGroupMatches: groupMatches }));
vi.mock("@/src/tournament/knockout", () => ({ loadKnockout: knockout, loadPublicBracket: bracket }));
vi.mock("@/src/tournament/upcoming-games", () => ({ loadUpcomingGames: upcoming }));

import { GET } from "@/app/api/public/[section]/route";
import { loadPublicSnapshot } from "@/src/tournament/public-data";

const sets = [{ homePoints: 21, awayPoints: 15 }, { homePoints: 21, awayPoints: 20 }];
const match = (resultType: string, active: boolean) => ({ id: "secret-match", sequence: 1, group: "Group A", homeTeamName: "Alpine", awayTeamName: "Bears", resultType, sets: resultType === "unplayed" ? null : sets, assignment: { courtId: "secret-court", courtName: "Court 1", active } });
const get = (section: string) => GET(new Request("http://localhost/"), { params: Promise.resolve({ section }) });

/** Runs the transaction with one result per query, in order. The first query reads the current tournament. */
function answer(...results: object[][]) {
  const query = (rows: object[]): unknown => new Proxy(Promise.resolve(rows), {
    get: (promise, property) => property === "then" ? promise.then.bind(promise) : () => query(rows)
  });
  const tx = { select: () => query(results.shift()!) };
  transaction.mockImplementation((operation) => operation(tx));
  return tx;
}
const tournament = (currentStage: string) => [{ id: "secret-tournament", name: "Summer Cup", currentStage }];

beforeEach(() => { vi.resetAllMocks(); });

describe("public data", () => {
  it("reads a section from one read-only snapshot", async () => {
    const tx = answer(tournament("groups"));
    upcoming.mockResolvedValue({ tournamentName: "Summer Cup", games: [] });
    const snapshot = await loadPublicSnapshot("upcoming");
    expect(snapshot).toMatchObject({ tournament: { name: "Summer Cup", stage: "groups" }, data: { games: [] } });
    expect(Date.parse(snapshot.checkedAt)).not.toBeNaN();
    expect(transaction).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
    expect(upcoming.mock.calls[0]![0]).toBe(tx);
  });

  it("publishes all matches without internal IDs, and a court only while a match is open", async () => {
    answer(tournament("semifinals"));
    groupMatches.mockResolvedValue({ tournament: { id: "secret", currentStage: "semifinals" }, rounds: [{ roundNumber: 1, matches: [match("normal", false)], byes: [{ group: "Group A", teamName: "Eagles" }] }] });
    knockout.mockResolvedValue({ semifinals: [{ ...match("unplayed", true), name: "Semifinal 1" }, { ...match("unplayed", false), name: "Semifinal 2" }], final: null, thirdPlace: null });
    const response = await get("matches");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const text = await response.text();
    expect(text).not.toContain("secret");
    const { data } = JSON.parse(text);
    expect(data.rounds[0].matches[0]).toEqual({ group: "Group A", roundNumber: 1, homeTeamName: "Alpine", awayTeamName: "Bears", sets, forfeit: false, courtName: null });
    expect(data.knockout.map((row: { group: string; courtName: string | null }) => [row.group, row.courtName])).toEqual([["Semifinal 1", "Court 1"], ["Semifinal 2", null]]);
  });

  it("publishes the planned matches during preparation, before any match is stored", async () => {
    const team = (name: string, groupLabel: string) => ({ id: `secret-${name}`, name, groupLabel });
    const groupA = ["A1", "A2", "A3", "A4", "A5"].map((name) => team(name, "Group A"));
    const preparation = async (teams: object[]) => {
      answer(tournament("setup"), teams);
      groupMatches.mockResolvedValue({ tournament: { id: "secret", currentStage: "setup" }, rounds: [] });
      knockout.mockResolvedValue({ semifinals: [], final: null, thirdPlace: null });
      const { data } = await loadPublicSnapshot("matches");
      expect(JSON.stringify(data)).not.toContain("secret");
      return data!;
    };
    const full = await preparation([...groupA, ...["B1", "B2", "B3"].map((name) => team(name, "Group B"))]);
    expect(full.started).toBe(false);
    expect(full.rounds).toHaveLength(5);
    expect(full.rounds[0]!.matches.map((row) => [row.group, row.homeTeamName, row.awayTeamName])).toEqual([["Group A", "A2", "A5"], ["Group B", "B2", "B3"], ["Group A", "A3", "A4"]]);
    // The incomplete Group B names no refereeing team yet.
    expect(full.rounds[0]!.refereeing).toEqual([{ group: "Group A", teamName: "A1" }]);
    expect((await preparation([groupA[0]!])).rounds).toEqual([]);
    expect((await preparation([])).rounds).toEqual([]);
  });

  it("adds the latest results to home, and placements only once finalized", async () => {
    const rows = [
      { id: "secret-2", stage: "final", groupLabel: null, roundNumber: null, resultType: "forfeit", homeTeamName: "Alpine", awayTeamName: "Drift" },
      { id: "secret-1", stage: "groups", groupLabel: "Group A", roundNumber: 5, resultType: "normal", homeTeamName: "Alpine", awayTeamName: "Bears" }
    ];
    const setRows = [...sets.map((set) => ({ matchId: "secret-1", ...set })), { matchId: "secret-2", homePoints: 21, awayPoints: 0 }];
    upcoming.mockResolvedValue({ games: [] });
    bracket.mockResolvedValue({ placements: { finalized: true } });
    answer(tournament("final_stage"), rows, setRows);
    const open = await loadPublicSnapshot("home");
    expect(open.data?.placements).toBeNull();
    expect(open.data?.recentResults).toMatchObject([{ group: "Final", forfeit: true, sets: [{ homePoints: 21, awayPoints: 0 }] }, { group: "Group A", roundNumber: 5, forfeit: false, sets }]);
    expect(JSON.stringify(open)).not.toContain("secret");
    answer(tournament("finalized"), []);
    expect((await loadPublicSnapshot("home")).data).toMatchObject({ recentResults: [], placements: { finalized: true } });
  });

  it("answers without a tournament, rejects unknown sections, and hides failure details", async () => {
    answer([]);
    expect(await (await get("bracket")).json()).toMatchObject({ tournament: null, data: null });
    for (const section of ["organizer", "toString", "__proto__"]) expect((await get(section)).status).toBe(404);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    transaction.mockRejectedValue(new Error("secret host unreachable"));
    const failed = await get("home");
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain("secret");
    expect(log).toHaveBeenCalledOnce();
  });
});
