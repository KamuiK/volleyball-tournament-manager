import { describe, expect, it } from "vitest";
import { loadGroupTables } from "@/src/tournament/group-tables";

/** Answers the four queries in order: groups, teams, matches with sets, lots. */
function executorFor(...results: object[][]) {
  const query = (rows: object[]): unknown => new Proxy(Promise.resolve(rows), {
    get: (promise, property) => property === "then" ? promise.then.bind(promise) : () => query(rows)
  });
  return { select: () => query(results.shift()!) } as never;
}

const groups = [{ id: "ga", label: "Group A" }, { id: "gb", label: "Group B" }];
const teams = ["A1", "A2", "B1", "B2"].map((id) => ({ id, name: id, groupId: id.startsWith("A") ? "ga" : "gb" }));
const rowsFor = (letter: "A" | "B", resultType: string, ...sets: [number | null, number | null][]) => sets.map(([homePoints, awayPoints]) => ({
  matchId: `m${letter}`, groupId: letter === "A" ? "ga" : "gb", resultType, homeTeamId: `${letter}1`, awayTeamId: `${letter}2`, homePoints, awayPoints
}));
const drawnA = rowsFor("A", "normal", [21, 15], [15, 21]);

describe("group tables", () => {
  it("combines the sets of each match and applies lots to their own group only", async () => {
    const [a, b] = await loadGroupTables(executorFor(groups, teams, [...drawnA, ...rowsFor("B", "normal", [21, 15], [15, 21])], [
      { groupId: "ga", rank: 1, teamId: "A2" }, { groupId: "ga", rank: 2, teamId: "A1" }
    ]), "tournament");
    expect(a).toMatchObject({ id: "ga", group: "Group A", matchCount: 1, openMatches: 0 });
    expect(a!.rows.map((row) => [row.teamId, row.rank, row.byLot, row.pointsFor])).toEqual([["A2", 1, true, 36], ["A1", 2, true, 36]]);
    expect(b!.rows.map((row) => [row.rank, row.tied, row.byLot])).toEqual([[1, true, false], [1, true, false]]);
  });

  it("counts unplayed and incomplete results as open and leaves them out of the standings", async () => {
    const [a, b] = await loadGroupTables(executorFor(groups, teams, [...rowsFor("A", "unplayed", [null, null]), ...rowsFor("B", "normal", [21, 15])], []), "tournament");
    for (const table of [a!, b!]) {
      expect(table).toMatchObject({ matchCount: 1, openMatches: 1 });
      expect(table.rows.every((row) => row.played === 0)).toBe(true);
    }
  });
});
