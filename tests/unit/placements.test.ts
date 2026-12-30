import { describe, expect, it } from "vitest";
import type { KnockoutResult } from "@/src/tournament/bracket";
import { formatPlace, getPlacements } from "@/src/tournament/placements";

type Sets = [number, number][];
/** The winner is the team that won more sets. */
const match = (stage: KnockoutResult["stage"], home: string, away: string, sets: Sets | null, resultType: "normal" | "forfeit" = "normal"): KnockoutResult => {
  const homeSets = sets?.filter(([homePoints, awayPoints]) => homePoints > awayPoints).length ?? 0;
  return {
    stage, resultType: sets ? resultType : "unplayed", homeTeamId: home, homeTeamName: `Team ${home}`, awayTeamId: away, awayTeamName: `Team ${away}`,
    winnerTeamId: sets ? homeSets > sets.length / 2 ? home : away : null,
    sets: sets?.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints })) ?? null
  };
};
const final = match("final", "A", "B", [[21, 10], [21, 10]]);
const summary = (...input: Parameters<typeof getPlacements>) => getPlacements(...input).rows.map(({ place, joint, team }) => [place, joint, team?.teamId ?? null]);

describe("placements without a third-place match", () => {
  it("compares signed differences over all semifinal sets, including a deciding set", () => {
    // C lost 1–2 with 21+10+9 to 10+21+11: −2. D lost 0–2 with 19+19 to 21+21: −4.
    const matches = [match("semifinals", "A", "C", [[10, 21], [21, 10], [11, 9]]), match("semifinals", "D", "B", [[19, 21], [19, 21]]), final];
    expect(summary(matches, false)).toEqual([[1, false, "A"], [2, false, "B"], [3, false, "C"], [4, false, "D"]]);
    expect(getPlacements(matches, false).differences).toEqual([{ teamName: "Team C", difference: -2 }, { teamName: "Team D", difference: -4 }]);
  });
  it("ranks a loser with a positive difference first, whichever semifinal it played", () => {
    const matches = [match("semifinals", "A", "C", [[21, 19], [21, 19]]), match("semifinals", "B", "D", [[23, 22], [2, 21], [11, 9]]), final];
    expect(summary(matches, false).slice(2)).toEqual([[3, false, "D"], [4, false, "C"]]);
  });
  it("counts forfeit scores", () => {
    const matches = [match("semifinals", "A", "C", [[21, 0], [21, 0]], "forfeit"), match("semifinals", "B", "D", [[21, 1], [21, 0]]), final];
    expect(getPlacements(matches, false).differences).toEqual([{ teamName: "Team D", difference: -41 }, { teamName: "Team C", difference: -42 }]);
  });
  it("gives joint third and no fourth place when differences are equal", () => {
    const matches = [match("semifinals", "A", "C", [[21, 19], [21, 19]]), match("semifinals", "B", "D", [[21, 18], [22, 21]]), final];
    const { rows, blockers } = getPlacements(matches, false);
    expect(rows.slice(2).map((row) => [formatPlace(row), row.team?.teamId])).toEqual([["Joint 3rd place", "C"], ["Joint 3rd place", "D"]]);
    expect(blockers).toEqual([]);
  });
  it("leaves third place open while semifinal results can still change", () => {
    const { rows, differences, blockers } = getPlacements([match("semifinals", "A", "C", [[21, 19], [21, 19]]), match("semifinals", "B", "D", [[21, 1], [21, 1]])], false);
    expect(rows.map((row) => row.team)).toEqual([null, null, null, null]);
    expect(differences).toBeNull();
    expect(blockers).toEqual(["The final stage has not started."]);
  });
});

describe("placements with a third-place match", () => {
  const semifinals = [match("semifinals", "A", "C", [[21, 19], [21, 19]]), match("semifinals", "B", "D", [[21, 1], [21, 1]])];
  it("uses only its result, even against the point difference", () => {
    expect(summary([...semifinals, final, match("third_place", "C", "D", [[0, 21], [0, 21]], "forfeit")], true).slice(2)).toEqual([[3, false, "D"], [4, false, "C"]]);
  });
  it("needs both results before finalizing", () => {
    const open = [...semifinals, match("final", "A", "B", null), match("third_place", "C", "D", null)];
    expect(getPlacements(open, true)).toMatchObject({ differences: null, blockers: ["The final has no result.", "The third-place match has no result."] });
    expect(summary(open, true).map((row) => row[2])).toEqual([null, null, null, null]);
  });
});
