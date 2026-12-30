import { describe, expect, it } from "vitest";
import { getCourtAssignmentConflict, type ActiveAssignment, type AssignmentRuleInput } from "@/src/tournament/court-assignments";
import { getRequiredStageFailure } from "@/src/tournament/setup";

const match = {
  id: "match-current",
  resultType: "unplayed" as const,
  homeTeamId: "team-home",
  homeTeamName: "Alpine",
  awayTeamId: "team-away",
  awayTeamName: "Bears"
};
const court = { id: "court-target", name: "Court 1" };
const input = (overrides: Partial<AssignmentRuleInput> = {}): AssignmentRuleInput => ({ match, court, activeAssignments: [], ...overrides });
const active = (overrides: Partial<ActiveAssignment> = {}): ActiveAssignment => ({
  matchId: "match-other",
  courtId: "court-other",
  courtName: "Court 2",
  matchName: "Comets vs Drift",
  resultType: "unplayed",
  teamIds: ["team-other-home", "team-other-away"],
  teamNames: ["Comets", "Drift"],
  ...overrides
});

describe("court assignment rules", () => {
  it("allows an eligible unassigned match on a free court", () => {
    expect(getCourtAssignmentConflict(input())).toBeNull();
  });

  it("rejects completed matches with a message naming the match", () => {
    const message = getCourtAssignmentConflict(input({ match: { ...match, resultType: "normal" } }));
    expect(message).toBe("Match Alpine vs Bears is already completed and cannot be assigned.");
    expect(message).toContain("Alpine vs Bears");
  });

  it("rejects matches without both teams", () => {
    expect(getCourtAssignmentConflict(input({ match: { ...match, awayTeamId: null, awayTeamName: null } })))
      .toBe("Match Alpine vs Unknown team must have both teams before it can be assigned to Court 1.");
  });

  it("rejects an already assigned match and names both courts and the match", () => {
    expect(getCourtAssignmentConflict(input({ currentAssignment: { courtId: "court-old", courtName: "Court 3" } })))
      .toBe("Match Alpine vs Bears is already assigned to court “Court 3”. Remove that assignment before assigning it to court “Court 1”.");
  });

  it("rejects a court occupied by another active uncompleted match", () => {
    expect(getCourtAssignmentConflict(input({ activeAssignments: [active({ courtId: court.id, courtName: court.name })] })))
      .toBe("Court “Court 1” is already assigned to match Comets vs Drift, involving Comets; it cannot take match Alpine vs Bears.");
  });

  it("rejects a team already assigned as the home team", () => {
    expect(getCourtAssignmentConflict(input({ activeAssignments: [active({ teamIds: [match.homeTeamId, "team-x"], teamNames: ["Alpine", "X"] })] })))
      .toContain("Team Alpine is already assigned to court “Court 2” for match Comets vs Drift");
  });

  it("rejects a team already assigned as the away team", () => {
    expect(getCourtAssignmentConflict(input({ activeAssignments: [active({ teamIds: ["team-x", match.awayTeamId], teamNames: ["X", "Bears"] })] })))
      .toContain("Team Bears is already assigned to court “Court 2” for match Comets vs Drift");
  });

  it("allows completed historical assignments and ignores the moving match for team conflicts", () => {
    expect(getCourtAssignmentConflict(input({ moving: true, currentAssignment: { courtId: "old-court", courtName: "Court 0" }, activeAssignments: [active({ matchId: match.id, teamIds: [match.homeTeamId], teamNames: ["Alpine"] })] }))).toBeNull();
    expect(getCourtAssignmentConflict(input({ activeAssignments: [active({ resultType: "normal", teamIds: [match.homeTeamId], teamNames: ["Alpine"] })] }))).toBeNull();
  });

  it("rejects moving to the same court", () => {
    expect(getCourtAssignmentConflict(input({ moving: true, currentAssignment: { courtId: court.id, courtName: court.name } })))
      .toBe("Match Alpine vs Bears is already assigned to court “Court 1”. Choose a different free court to move it.");
  });

  it("enforces the groups stage", () => {
    const message = "Court assignments are available only during the group stage.";
    expect(getRequiredStageFailure("groups", "groups", message)).toBeNull();
    expect(getRequiredStageFailure("setup", "groups", message)).toBe(message);
    expect(getRequiredStageFailure("semifinals", "groups", message)).toBe(message);
  });
});
