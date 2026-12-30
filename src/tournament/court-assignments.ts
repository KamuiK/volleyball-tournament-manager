import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { courtAssignments, courts, matches, teams, type Match, type Tournament } from "@/src/db/schema";
import { withLockedTournament, type ActionResult, type Transaction } from "@/src/tournament/setup";
import { openMatchStages } from "@/src/tournament/stage-labels";

export type AssignmentMatch = {
  id: string;
  resultType: "unplayed" | "normal" | "forfeit";
  homeTeamId: string | null;
  homeTeamName: string | null;
  awayTeamId: string | null;
  awayTeamName: string | null;
};

export type ActiveAssignment = {
  matchId: string;
  courtId: string;
  matchName: string;
  courtName: string;
  resultType: "unplayed" | "normal" | "forfeit";
  teamIds: string[];
  teamNames: string[];
};

export type AssignmentRuleInput = {
  match: AssignmentMatch;
  court: { id: string; name: string };
  currentAssignment?: { courtId: string; courtName: string } | null;
  activeAssignments: ActiveAssignment[];
  moving?: boolean;
};

function displayMatch(match: AssignmentMatch) {
  return `${match.homeTeamName ?? "Unknown team"} vs ${match.awayTeamName ?? "Unknown team"}`;
}

/** Returns the first assignment conflict, or null when the assignment is allowed. */
export function getCourtAssignmentConflict(input: AssignmentRuleInput): string | null {
  const { match, court, activeAssignments, currentAssignment, moving = false } = input;
  const matchName = displayMatch(match);
  if (match.resultType !== "unplayed") return `Match ${matchName} is already completed and cannot be assigned.`;
  if (!match.homeTeamId || !match.awayTeamId || !match.homeTeamName || !match.awayTeamName) {
    return `Match ${matchName} must have both teams before it can be assigned to ${court.name}.`;
  }
  if (moving && currentAssignment?.courtId === court.id) {
    return `Match ${matchName} is already assigned to court “${court.name}”. Choose a different free court to move it.`;
  }
  if (!moving && currentAssignment) {
    return `Match ${matchName} is already assigned to court “${currentAssignment.courtName}”. Remove that assignment before assigning it to court “${court.name}”.`;
  }

  const otherAssignments = activeAssignments.filter((assignment) => assignment.matchId !== match.id);
  const courtAssignment = otherAssignments.find((assignment) => assignment.courtId === court.id);
  if (courtAssignment) {
    return `Court “${court.name}” is already assigned to match ${courtAssignment.matchName}; it cannot take match ${matchName}.`;
  }

  for (const teamId of [match.homeTeamId, match.awayTeamId]) {
    const teamAssignment = otherAssignments.find((assignment) => assignment.resultType === "unplayed" && assignment.teamIds.includes(teamId));
    if (teamAssignment) {
      const teamName = teamAssignment.teamNames[teamAssignment.teamIds.indexOf(teamId)] ?? "A team";
      return `Team ${teamName} is already assigned to court “${teamAssignment.courtName}” for match ${teamAssignment.matchName}; it cannot play match ${matchName} on court “${court.name}”.`;
    }
  }
  return null;
}

const failure = (message: string): ActionResult => ({ ok: false, message });

/** Runs an assignment change under the tournament lock. Only matches of the open stage can be assigned (FR-03). */
function withOpenStages(operation: (tx: Transaction, tournament: Tournament, stages: Match["stage"][]) => Promise<ActionResult>) {
  return withLockedTournament(async (tx, tournament) => {
    const stages = openMatchStages[tournament.currentStage];
    if (stages.length === 0) return failure("Court assignments are available only while a group, semifinal, or final stage is open.");
    return operation(tx, tournament, stages);
  });
}

async function loadMatchAndCourt(tx: Transaction, tournamentId: string, stages: Match["stage"][], matchId: string, courtId: string) {
  const homeTeams = alias(teams, "assignment_home_team");
  const awayTeams = alias(teams, "assignment_away_team");
  const [match] = await tx.select({
    id: matches.id,
    resultType: matches.resultType,
    homeTeamId: matches.homeTeamId,
    homeTeamName: homeTeams.name,
    awayTeamId: matches.awayTeamId,
    awayTeamName: awayTeams.name
  }).from(matches)
    .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .where(and(eq(matches.id, matchId), eq(matches.tournamentId, tournamentId), inArray(matches.stage, stages)))
    .limit(1);
  const [court] = await tx.select({ id: courts.id, name: courts.name }).from(courts)
    .where(and(eq(courts.id, courtId), eq(courts.tournamentId, tournamentId))).limit(1);
  if (!match) return { error: "That match could not be found in the open stage of the current tournament. Refresh and try again." } as const;
  if (!court) return { error: "That court could not be found in the current tournament. Refresh and try again." } as const;
  return { match, court } as const;
}

async function loadActiveAssignments(tx: Transaction, tournamentId: string): Promise<ActiveAssignment[]> {
  const homeTeams = alias(teams, "active_home_team");
  const awayTeams = alias(teams, "active_away_team");
  const rows = await tx.select({
    matchId: matches.id,
    courtId: courts.id,
    courtName: courts.name,
    homeTeamId: matches.homeTeamId,
    homeTeamName: homeTeams.name,
    awayTeamId: matches.awayTeamId,
    awayTeamName: awayTeams.name,
    resultType: matches.resultType
  }).from(courtAssignments)
    .innerJoin(matches, eq(matches.id, courtAssignments.matchId))
    .innerJoin(courts, eq(courts.id, courtAssignments.courtId))
    .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .where(and(isNull(courtAssignments.releasedAt), eq(matches.tournamentId, tournamentId)));
  return rows.map((row) => ({
    matchId: row.matchId,
    courtId: row.courtId,
    courtName: row.courtName,
    matchName: `${row.homeTeamName ?? "Unknown team"} vs ${row.awayTeamName ?? "Unknown team"}`,
    resultType: row.resultType,
    teamIds: [row.homeTeamId, row.awayTeamId].filter((id): id is string => id !== null),
    teamNames: [
      row.homeTeamId ? row.homeTeamName ?? "Unknown team" : null,
      row.awayTeamId ? row.awayTeamName ?? "Unknown team" : null
    ].filter((name): name is string => name !== null)
  }));
}

export async function assignMatchToCourt(matchId: string, courtId: string): Promise<ActionResult> {
  return withOpenStages(async (tx, tournament, stages) => {
    const loaded = await loadMatchAndCourt(tx, tournament.id, stages, matchId, courtId);
    if ("error" in loaded && loaded.error) return failure(loaded.error);
    const [existing] = await tx.select({ courtId: courtAssignments.courtId }).from(courtAssignments)
      .where(eq(courtAssignments.matchId, matchId)).limit(1);
    const [existingCourt] = existing ? await tx.select({ name: courts.name }).from(courts).where(eq(courts.id, existing.courtId)).limit(1) : [];
    const conflict = getCourtAssignmentConflict({ match: loaded.match, court: loaded.court, currentAssignment: existing ? { courtId: existing.courtId, courtName: existingCourt?.name ?? "another court" } : null, activeAssignments: await loadActiveAssignments(tx, tournament.id) });
    if (conflict) return failure(conflict);
    await tx.insert(courtAssignments).values({ matchId, courtId });
    return { ok: true, message: `Match ${displayMatch(loaded.match)} assigned to ${loaded.court.name}.` };
  });
}

export async function moveMatchToCourt(matchId: string, courtId: string): Promise<ActionResult> {
  return withOpenStages(async (tx, tournament, stages) => {
    const loaded = await loadMatchAndCourt(tx, tournament.id, stages, matchId, courtId);
    if ("error" in loaded && loaded.error) return failure(loaded.error);
    const [assignment] = await tx.select({ id: courtAssignments.id, courtId: courtAssignments.courtId }).from(courtAssignments)
      .where(and(eq(courtAssignments.matchId, matchId), isNull(courtAssignments.releasedAt))).limit(1);
    if (!assignment) return failure(`Match ${displayMatch(loaded.match)} has no active court assignment to move.`);
    const [currentCourt] = await tx.select({ name: courts.name }).from(courts).where(eq(courts.id, assignment.courtId)).limit(1);
    const conflict = getCourtAssignmentConflict({ match: loaded.match, court: loaded.court, moving: true, currentAssignment: { courtId: assignment.courtId, courtName: currentCourt?.name ?? "another court" }, activeAssignments: await loadActiveAssignments(tx, tournament.id) });
    if (conflict) return failure(conflict);
    await tx.update(courtAssignments).set({ courtId }).where(eq(courtAssignments.id, assignment.id));
    return { ok: true, message: `Match ${displayMatch(loaded.match)} moved to ${loaded.court.name}.` };
  });
}

export async function removeMatchAssignment(matchId: string): Promise<ActionResult> {
  const homeTeams = alias(teams, "remove_home_team");
  const awayTeams = alias(teams, "remove_away_team");
  return withOpenStages(async (tx, tournament, stages) => {
    const [assignment] = await tx.select({ id: courtAssignments.id, courtName: courts.name, homeTeamName: homeTeams.name, awayTeamName: awayTeams.name }).from(courtAssignments)
      .innerJoin(matches, eq(matches.id, courtAssignments.matchId))
      .innerJoin(courts, eq(courts.id, courtAssignments.courtId))
      .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
      .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
      .where(and(eq(courtAssignments.matchId, matchId), eq(matches.tournamentId, tournament.id), inArray(matches.stage, stages), isNull(courtAssignments.releasedAt))).limit(1);
    if (!assignment) return failure("That match has no active court assignment to remove. It may already have been released or removed.");
    await tx.delete(courtAssignments).where(eq(courtAssignments.id, assignment.id));
    return { ok: true, message: `Court assignment for ${assignment.homeTeamName ?? "Unknown team"} vs ${assignment.awayTeamName ?? "Unknown team"} on ${assignment.courtName} removed.` };
  });
}

export async function releaseMatchAssignment(tx: Transaction, matchId: string): Promise<void> {
  await tx.update(courtAssignments).set({ releasedAt: new Date() })
    .where(and(eq(courtAssignments.matchId, matchId), isNull(courtAssignments.releasedAt)));
}
