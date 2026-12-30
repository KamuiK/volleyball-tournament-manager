import { describe, expect, it } from "vitest";
import { buildBracket, getFinalStatus, type KnockoutResult } from "@/src/tournament/bracket";

const match = (home: string, away: string, overrides: Partial<KnockoutResult> = {}): KnockoutResult => ({
  stage: "semifinals", resultType: "unplayed", homeTeamId: home, homeTeamName: `Team ${home}`, awayTeamId: away, awayTeamName: `Team ${away}`, winnerTeamId: null, sets: null, ...overrides
});
const sets = [{ homePoints: 21, awayPoints: 10 }, { homePoints: 21, awayPoints: 12 }];
const won = (home: string, away: string, winnerTeamId: string, overrides: Partial<KnockoutResult> = {}) => match(home, away, { resultType: "normal", winnerTeamId, sets, ...overrides });

describe("final readiness", () => {
  it("pairs the winner of semifinal 1 with the winner of semifinal 2", () => {
    expect(getFinalStatus([won("A", "W", "W"), won("V", "B", "V", { resultType: "forfeit" })])).toEqual({
      blockers: [], finalists: [{ teamId: "W", teamName: "Team W" }, { teamId: "V", teamName: "Team V" }]
    });
  });
  it("names every semifinal without a result", () => {
    expect(getFinalStatus([match("A", "W"), match("V", "B")]).blockers).toEqual(["Semifinal 1 has no result.", "Semifinal 2 has no result."]);
    expect(getFinalStatus([won("A", "W", "A"), match("V", "B")])).toEqual({ blockers: ["Semifinal 2 has no result."], finalists: null });
    expect(getFinalStatus([])).toMatchObject({ finalists: null, blockers: [expect.stringContaining("not been created")] });
  });
  it("does not accept a result without a winner or sets", () => {
    expect(getFinalStatus([won("A", "W", "A", { winnerTeamId: null }), won("V", "B", "V")]).finalists).toBeNull();
    expect(getFinalStatus([won("A", "W", "A", { sets: null }), won("V", "B", "V")]).finalists).toBeNull();
  });
});

describe("bracket", () => {
  it("shows slots before any participant is known", () => {
    const bracket = buildBracket([], false);
    expect(bracket.semifinals.map(({ name, home, away }) => [name, home, away])).toEqual([
      ["Semifinal 1", { slot: "A1", teamName: null }, { slot: "B2", teamName: null }],
      ["Semifinal 2", { slot: "B1", teamName: null }, { slot: "A2", teamName: null }]
    ]);
    expect(bracket.final).toEqual({ name: "Final", home: { slot: "Winner of semifinal 1", teamName: null }, away: { slot: "Winner of semifinal 2", teamName: null }, winner: null, sets: null, forfeit: false });
  });
  it("moves a semifinal winner into its slot of the final and shows results without IDs", () => {
    const bracket = buildBracket([match("id-1", "id-2", { homeTeamName: "Alpine", awayTeamName: "Bears" }), won("id-3", "id-4", "id-4", { homeTeamName: "Comets", awayTeamName: "Drift" })], false);
    expect(bracket.semifinals[1]).toMatchObject({ winner: "away", sets });
    expect([bracket.final.home.teamName, bracket.final.away.teamName]).toEqual([null, "Drift"]);
    expect(JSON.stringify(bracket)).not.toContain("id-");
  });
  it("uses the stored final once it exists", () => {
    const bracket = buildBracket([won("A", "W", "A"), won("V", "B", "B"), won("A", "B", "B", { stage: "final", resultType: "forfeit" })], false);
    expect(bracket.thirdPlace).toBeNull();
    expect(bracket.final).toMatchObject({ home: { teamName: "Team A" }, away: { teamName: "Team B" }, winner: "away", forfeit: true });
  });
  it("shows the semifinal losers in the third-place match only while it is enabled", () => {
    const semifinals = [won("A", "W", "A"), match("V", "B")];
    expect(buildBracket(semifinals, false).thirdPlace).toBeNull();
    expect(buildBracket(semifinals, true).thirdPlace).toMatchObject({ home: { slot: "Loser of semifinal 1", teamName: "Team W" }, away: { slot: "Loser of semifinal 2", teamName: null }, winner: null });
    expect(buildBracket([...semifinals, won("W", "B", "B", { stage: "third_place" })], true).thirdPlace).toMatchObject({ away: { teamName: "Team B" }, winner: "away" });
  });
});
