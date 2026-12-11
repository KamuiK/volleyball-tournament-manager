export type SetupIssue = { field?: string; message: string };

export function normalizeName(value: unknown): string | SetupIssue {
  if (typeof value !== "string") return { message: "Enter a name." };
  const name = value.trim();
  if (!name) return { message: "Enter a name." };
  if (name.length > 160) return { message: "Names must be 160 characters or fewer." };
  return name;
}

export function validateStartReadiness(input: {
  stage: string;
  teamCount: number;
  assignedTeamCount: number;
  groupACount: number;
  groupBCount: number;
  courtCount: number;
}): SetupIssue | null {
  return getStartReadinessBlockers(input)[0] ?? null;
}

export type StartReadinessInput = {
  stage: string;
  teamCount: number;
  assignedTeamCount: number;
  groupACount: number;
  groupBCount: number;
  courtCount: number;
};

export type StartReadinessDetails = {
  unassignedTeamNames?: string[];
};

function formatNameList(names: string[], limit = 3) {
  const visibleNames = names.slice(0, limit);
  const remainder = names.length - visibleNames.length;
  const listed = visibleNames.join(", ");
  return remainder > 0 ? `${listed}, and ${remainder} more teams` : listed;
}

export function getStartReadinessBlockers(input: StartReadinessInput, details: StartReadinessDetails = {}): SetupIssue[] {
  if (input.stage !== "setup") {
    return [{ message: "The group stage has started, so tournament setup can no longer be edited. Use a reset to return to preparation." }];
  }
  const blockers: SetupIssue[] = [];
  if (input.teamCount < 10) blockers.push({ message: "Add at least 10 teams before starting the group stage." });
  if (input.teamCount > 12) blockers.push({ message: "Remove teams so there are no more than 12 before starting the group stage." });
  if (input.assignedTeamCount !== input.teamCount) {
    const names = details.unassignedTeamNames ?? [];
    blockers.push({ message: names.length > 0
      ? `Assign ${formatNameList(names)} to Group A or Group B.`
      : "Assign every team to Group A or Group B before starting the group stage." });
  }
  if (![5, 6].includes(input.groupACount) || ![5, 6].includes(input.groupBCount)) {
    const groupATeamLabel = input.groupACount === 1 ? "team" : "teams";
    const groupBTeamLabel = input.groupBCount === 1 ? "team" : "teams";
    blockers.push({ message: `Groups must contain 5–6 teams each. Currently Group A has ${input.groupACount} ${groupATeamLabel} and Group B has ${input.groupBCount} ${groupBTeamLabel}.` });
  }
  if (input.courtCount < 1) blockers.push({ message: "Add at least one court before starting the group stage." });
  return blockers;
}
