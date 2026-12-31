import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Database } from "@/src/db";
import { courtAssignments, courts, groups, matches, teams } from "@/src/db/schema";
import type { Transaction } from "@/src/tournament/setup";
import { matchStageLabels } from "@/src/tournament/stage-labels";

/** Every court with its active assignment, if any. */
export async function loadCourtAvailability(tournamentId: string, executor: Database | Transaction = db) {
  const homeTeams = alias(teams, "court_match_home_team");
  const awayTeams = alias(teams, "court_match_away_team");
  const rows = await executor.select({
    id: courts.id,
    name: courts.name,
    occupied: sql<boolean>`${courtAssignments.id} is not null`.as("occupied"),
    matchId: matches.id,
    stage: matches.stage,
    homeTeamName: homeTeams.name,
    awayTeamName: awayTeams.name,
    groupLabel: groups.label,
    roundNumber: matches.roundNumber
  }).from(courts)
    .leftJoin(courtAssignments, and(eq(courtAssignments.courtId, courts.id), isNull(courtAssignments.releasedAt)))
    .leftJoin(matches, eq(matches.id, courtAssignments.matchId))
    .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .leftJoin(groups, eq(groups.id, matches.groupId))
    .where(eq(courts.tournamentId, tournamentId))
    .orderBy(asc(courts.createdAt), asc(courts.id));
  return rows.map((court) => ({
    id: court.id,
    name: court.name,
    occupied: court.occupied,
    assignedMatch: court.matchId && court.stage ? {
      id: court.matchId,
      homeTeamName: court.homeTeamName ?? "Unknown team",
      awayTeamName: court.awayTeamName ?? "Unknown team",
      // Knockout matches have no group or round, so they show their stage instead.
      group: court.groupLabel ?? matchStageLabels[court.stage],
      roundNumber: court.roundNumber
    } : null
  }));
}
