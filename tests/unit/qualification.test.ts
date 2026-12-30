import { describe, expect, it } from "vitest";
import { getQualificationTie, getSemifinalStatus, type QualificationGroup } from "@/src/tournament/qualification";
import type { StandingsRow } from "@/src/tournament/standings";

/** "1A 2B= 2C=" style rows; "*" marks a rank decided by lots. */
const rows = (text: string) => text.split(" ").map((item) => ({
  teamId: item[1], teamName: `Team ${item[1]}`, rank: Number(item[0]), tied: item.endsWith("="), byLot: item.endsWith("*")
}) as unknown as StandingsRow);
const group = (label: string, text: string, openMatches = 0): QualificationGroup => ({ group: label, matchCount: 10, openMatches, rows: rows(text) });

describe("ties that need a lot outcome", () => {
  it.each([
    ["1A= 1B= 3C 4D", 1, "AB"],
    ["1A= 1B= 1C= 4D", 1, "ABC"],
    ["1A 2B= 2C= 4D", 2, "BC"],
    ["1A 2B= 2C= 2D=", 2, "BCD"],
    ["1A= 1B= 3C= 3D=", 1, "AB"]
  ])("finds the tie in %s", (text, firstRank, ids) => {
    const tie = getQualificationTie(rows(text));
    expect(tie).toMatchObject({ firstRank, resolved: false });
    expect(tie?.teams.map((team) => team.teamId).join("")).toBe(ids);
  });

  it("ignores ties below the qualification cut", () => {
    expect(getQualificationTie(rows("1A 2B 3C= 3D="))).toBeNull();
    expect(getQualificationTie(rows("1A 2B 3C 4D"))).toBeNull();
  });

  it("reports a recorded tie as resolved, even when a lower tie remains", () => {
    expect(getQualificationTie(rows("1A 2B* 3C* 4D= 4E="))).toEqual({
      firstRank: 2, resolved: true, teams: [{ teamId: "B", teamName: "Team B" }, { teamId: "C", teamName: "Team C" }]
    });
  });
});

describe("semifinal status", () => {
  it("pairs A1 with B2 and B1 with A2, ignoring ties below the cut", () => {
    const { blockers, pairings } = getSemifinalStatus([group("Group A", "1A 2B 3C= 3D="), group("Group B", "1V* 2W* 3X")]);
    expect(blockers).toEqual([]);
    expect(pairings?.map(({ name, home, away }) => `${name}: ${home.slot} ${home.teamId} ${away.slot} ${away.teamId}`))
      .toEqual(["Semifinal 1: A1 A B2 W", "Semifinal 2: B1 V A2 B"]);
  });

  it("names every blocker and gives no pairings while one exists", () => {
    expect(getSemifinalStatus([group("Group A", "1A 2B= 2C= 2D="), group("Group B", "1V 2W", 1)])).toEqual({
      pairings: null,
      blockers: ["Group A: record the lot outcome for Team B, Team C and Team D.", "Group B: 1 of 10 matches has no result."]
    });
    expect(getSemifinalStatus([{ ...group("Group A", "1A 2B"), matchCount: 0 }])).toEqual({
      pairings: null, blockers: ["Group A has no matches.", "Group B has no matches."]
    });
  });
});
