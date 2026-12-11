import { describe, expect, it } from "vitest";
import { getStartReadinessBlockers, normalizeName, validateStartReadiness } from "@/src/tournament/setup-validation";

describe("setup name validation", () => {
  it("trims names and rejects blank or overlong values", () => {
    expect(normalizeName("  Team One  ")).toBe("Team One");
    expect(normalizeName("  ")).toMatchObject({ message: "Enter a name." });
    expect(normalizeName("x".repeat(161))).toMatchObject({ message: "Names must be 160 characters or fewer." });
  });
});

describe("group stage readiness", () => {
  const ready = { stage: "setup", teamCount: 10, assignedTeamCount: 10, groupACount: 5, groupBCount: 5, courtCount: 1 };
  it.each([[10, 5, 5], [11, 5, 6], [12, 6, 6]])("accepts supported split %i / %i / %i", (teamCount, groupACount, groupBCount) => {
    expect(validateStartReadiness({ ...ready, teamCount, assignedTeamCount: teamCount, groupACount, groupBCount })).toBeNull();
  });
  it("reports team count, missing assignment, group split, court and stage blockers", () => {
    expect(validateStartReadiness({ ...ready, teamCount: 9 })).toMatchObject({ message: "Add at least 10 teams before starting the group stage." });
    expect(validateStartReadiness({ ...ready, assignedTeamCount: 9 })).toMatchObject({ message: "Assign every team to Group A or Group B before starting the group stage." });
    expect(validateStartReadiness({ ...ready, groupACount: 4 })).toMatchObject({ message: expect.stringContaining("Group A has 4 teams") });
    expect(validateStartReadiness({ ...ready, courtCount: 0 })).toMatchObject({ message: "Add at least one court before starting the group stage." });
    expect(validateStartReadiness({ ...ready, stage: "groups" })).toMatchObject({ message: expect.stringContaining("Use a reset") });
  });

  it("keeps server readiness messages and outcome unchanged when the UI supplies names", () => {
    expect(validateStartReadiness({ ...ready, assignedTeamCount: 9 })).toEqual({
      message: "Assign every team to Group A or Group B before starting the group stage."
    });
    expect(validateStartReadiness({ ...ready, groupACount: 1, groupBCount: 1 })).toEqual({
      message: "Groups must contain 5–6 teams each. Currently Group A has 1 team and Group B has 1 team."
    });
    expect(getStartReadinessBlockers({ ...ready, assignedTeamCount: 9 }, { unassignedTeamNames: ["Alpha"] })).toEqual([
      { message: "Assign Alpha to Group A or Group B." }
    ]);
  });

  it("returns all named blockers for the readiness panel from the same rules used by Start", () => {
    expect(getStartReadinessBlockers({ ...ready, teamCount: 0, assignedTeamCount: 0, groupACount: 0, groupBCount: 0, courtCount: 0 }).map(({ message }) => message)).toEqual([
      "Add at least 10 teams before starting the group stage.",
      "Groups must contain 5–6 teams each. Currently Group A has 0 teams and Group B has 0 teams.",
      "Add at least one court before starting the group stage."
    ]);
    expect(validateStartReadiness({ ...ready, teamCount: 0, assignedTeamCount: 0, groupACount: 0, groupBCount: 0, courtCount: 0 })).toEqual(
      getStartReadinessBlockers({ ...ready, teamCount: 0, assignedTeamCount: 0, groupACount: 0, groupBCount: 0, courtCount: 0 })[0]
    );
  });

  it("uses singular team wording only for groups of one", () => {
    expect(getStartReadinessBlockers({ ...ready, groupACount: 1, groupBCount: 1 })[0].message).toBe(
      "Groups must contain 5–6 teams each. Currently Group A has 1 team and Group B has 1 team."
    );
    expect(getStartReadinessBlockers({ ...ready, groupACount: 1, groupBCount: 2 })[0].message).toBe(
      "Groups must contain 5–6 teams each. Currently Group A has 1 team and Group B has 2 teams."
    );
  });

  it("caps named assignment blockers after the first few teams", () => {
    const blockers = getStartReadinessBlockers({ ...ready, assignedTeamCount: 3, groupACount: 3, groupBCount: 4, courtCount: 0 }, {
      unassignedTeamNames: ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf"]
    });
    expect(blockers).toEqual([
      { message: "Assign Alpha, Bravo, Charlie, and 4 more teams to Group A or Group B." },
      { message: "Groups must contain 5–6 teams each. Currently Group A has 3 teams and Group B has 4 teams." },
      { message: "Add at least one court before starting the group stage." }
    ]);
  });
});
