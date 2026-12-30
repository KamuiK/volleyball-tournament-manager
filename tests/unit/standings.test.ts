import { describe, expect, it } from "vitest";
import { calculateGroupStandings, type StandingsMatch } from "@/src/tournament/standings";

const teams = ["A", "B", "C", "D"].map((id) => ({ id, name: `Team ${id}` }));
const match = (homeTeamId: string, awayTeamId: string, ...sets: [number, number][]): StandingsMatch => ({
  homeTeamId, awayTeamId, sets: sets.length ? sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints })) : null
});
const order = (matches: StandingsMatch[], from = teams) => calculateGroupStandings(from, matches).map((row) => `${row.rank}${row.teamId}${row.tied ? "=" : ""}`);

describe("group standings", () => {
  it("counts wins, draws, losses, points, and difference from both sides", () => {
    const rows = calculateGroupStandings(teams, [match("A", "B", [21, 10], [21, 20]), match("C", "A", [21, 5], [19, 21]), match("C", "D")]);
    expect(rows.find((row) => row.teamId === "A")).toEqual({
      teamId: "A", teamName: "Team A", rank: 1, tied: false, byLot: false, played: 2, wins: 1, draws: 1, losses: 0, pointsFor: 68, pointsAgainst: 70, difference: -2, tablePoints: 3
    });
    expect(rows.find((row) => row.teamId === "B")).toMatchObject({ played: 1, losses: 1, pointsFor: 30, pointsAgainst: 42, difference: -12, tablePoints: 0 });
    expect(rows.find((row) => row.teamId === "D")).toMatchObject({ played: 0, tablePoints: 0 });
  });

  it("ranks by table points before point difference", () => {
    // A wins narrowly; B has a far better difference from one draw.
    expect(order([match("A", "C", [21, 20], [21, 20]), match("B", "D", [21, 0], [20, 21])])).toEqual(["1A", "2B", "3D", "4C"]);
  });

  it("uses difference, then points scored", () => {
    expect(order([match("A", "C", [21, 15], [21, 15]), match("B", "D", [21, 10], [21, 10])]).slice(0, 2)).toEqual(["1B", "2A"]);
    // A and B are both level on table points and difference; B scored more.
    expect(order([match("A", "C", [21, 11], [11, 21]), match("B", "D", [21, 20], [20, 21])])).toEqual(["1B", "1D", "3A", "3C"].map((value) => `${value}=`));
  });

  it("uses head-to-head for exactly two tied teams, whichever side was home", () => {
    // A and B: one win and one loss each, equal difference and points scored; B won the direct match.
    const direct = [match("A", "B", [15, 21], [15, 21]), match("A", "C", [21, 15], [21, 15]), match("B", "D", [15, 21], [15, 21])];
    const rows = calculateGroupStandings(teams, direct);
    const [a, b] = ["A", "B"].map((id) => rows.find((row) => row.teamId === id)!);
    expect([a!.tablePoints, a!.difference, a!.pointsFor]).toEqual([b!.tablePoints, b!.difference, b!.pointsFor]);
    expect(b!.rank).toBe(a!.rank - 1);
    expect([a!.tied, b!.tied]).toEqual([false, false]);
    const swapped = direct.map((item) => ({ homeTeamId: item.awayTeamId, awayTeamId: item.homeTeamId, sets: item.sets!.map((set) => ({ homePoints: set.awayPoints, awayPoints: set.homePoints })) }));
    expect(order(swapped)).toEqual(order(direct));
  });

  it("leaves two teams tied when the direct match was drawn or is not played", () => {
    expect(order([match("A", "B", [21, 15], [15, 21])], teams.slice(0, 2))).toEqual(["1A=", "1B="]);
    expect(order([match("A", "C", [21, 15], [21, 15]), match("B", "D", [21, 15], [21, 15]), match("A", "B")])).toEqual(["1A=", "1B=", "3C=", "3D="]);
  });

  it("does not use head-to-head when three teams are tied, and skips the shared ranks", () => {
    const cycle = [match("A", "B", [21, 15], [21, 15]), match("B", "C", [21, 15], [21, 15]), match("C", "A", [21, 15], [21, 15])];
    const withD = [...cycle, ...["A", "B", "C"].map((id) => match(id, "D", [21, 5], [21, 5]))];
    expect(order(withD)).toEqual(["1A=", "1B=", "1C=", "4D"]);
  });

  it("applies head-to-head to two teams still tied after points scored separated a third", () => {
    // A, B, and C each have one win and difference 0. C scored more, so A and B are compared directly.
    const matches = [match("A", "B", [21, 15], [21, 15]), match("B", "D", [21, 15], [21, 15]), match("D", "A", [21, 15], [21, 15]),
      match("C", "E", [21, 18], [21, 18]), match("E", "C", [21, 18], [21, 18])];
    const rows = calculateGroupStandings([...teams.slice(0, 3)], matches);
    expect(rows.map((row) => row.teamId)).toEqual(["C", "A", "B"]);
    expect(rows.every((row) => !row.tied)).toBe(true);
    expect(rows.map((row) => row.difference)).toEqual([0, 0, 0]);
  });

  describe("with recorded lots", () => {
    const drawnTie = [match("A", "B", [21, 15], [15, 21]), match("A", "C", [21, 15], [21, 15]), match("B", "D", [21, 15], [21, 15])];
    const withLots = (matches: StandingsMatch[], ...lots: [number, string][]) =>
      calculateGroupStandings(teams, matches, lots.map(([rank, teamId]) => ({ rank, teamId }))).map((row) => `${row.rank}${row.teamId}${row.tied ? "=" : ""}${row.byLot ? "*" : ""}`);

    it("orders the tied teams by the drawn ranks and leaves lower ties shared", () => {
      expect(withLots(drawnTie, [2, "A"], [1, "B"])).toEqual(["1B*", "2A*", "3C=", "3D="]);
    });

    it("ignores lots that do not match the current tie exactly", () => {
      const tied = ["1A=", "1B=", "3C=", "3D="];
      expect(withLots(drawnTie, [1, "A"], [2, "C"])).toEqual(tied);
      expect(withLots(drawnTie, [1, "A"], [2, "A"])).toEqual(tied);
      expect(withLots(drawnTie, [2, "A"], [3, "B"])).toEqual(tied);
      expect(withLots(drawnTie, [1, "A"], [2, "B"], [3, "C"])).toEqual(tied);
      expect(withLots(drawnTie, [3, "D"], [4, "C"])).toEqual(tied);
    });

    it("orders a tie of three teams at rank 2", () => {
      // A beats everyone; B, C, and D draw with each other and lose to A by the same score.
      const draw = (home: string, away: string) => match(home, away, [21, 20], [20, 21]);
      const threeTied = [...["B", "C", "D"].map((id) => match("A", id, [21, 5], [21, 5])), draw("B", "C"), draw("C", "D"), draw("D", "B")];
      expect(withLots(threeTied)).toEqual(["1A", "2B=", "2C=", "2D="]);
      expect(withLots(threeTied, [2, "D"], [3, "B"], [4, "C"])).toEqual(["1A", "2D*", "3B*", "4C*"]);
    });

    it("keeps head-to-head ahead of lots for the same two teams", () => {
      const direct = [match("A", "B", [15, 21], [15, 21]), match("A", "C", [21, 15], [21, 15]), match("B", "D", [15, 21], [15, 21])];
      const plain = withLots(direct);
      const a = plain.findIndex((row) => row.includes("A")), b = plain.findIndex((row) => row.includes("B"));
      expect(b).toBe(a - 1);
      expect(withLots(direct, [b + 1, "A"], [a + 1, "B"])).toEqual(plain);
    });

    it("never overrides an order that the criteria already decide", () => {
      expect(withLots([match("A", "B", [21, 15], [21, 15]), match("C", "D", [21, 20], [21, 20])], [1, "C"], [2, "A"])).toEqual(["1A", "2C", "3D", "4B"]);
    });
  });

  it("counts administrative 21–0 sets like any other set", () => {
    expect(calculateGroupStandings(teams, [match("A", "B", [21, 0], [21, 0])])[0]).toMatchObject({ teamId: "A", wins: 1, pointsFor: 42, pointsAgainst: 0, difference: 42 });
  });
});
