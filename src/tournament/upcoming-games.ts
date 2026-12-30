import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Database } from "@/src/db";
import { courtAssignments, courts, groups, matches, teams, tournaments } from "@/src/db/schema";
import type { Transaction } from "@/src/tournament/setup";
import { matchStageLabels, openMatchStages } from "@/src/tournament/stage-labels";

/** Public data: assigned, uncompleted matches of the open stage of the current tournament. Never add internal IDs here. */
export async function loadUpcomingGames(executor: Database | Transaction = db) {
  const [tournament] = await executor.select({ id: tournaments.id, name: tournaments.name, currentStage: tournaments.currentStage })
    .from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
  if (!tournament) return null;

  const homeTeams = alias(teams, "upcoming_home_team");
  const awayTeams = alias(teams, "upcoming_away_team");
  const rows = await executor.select({
    homeTeamName: homeTeams.name,
    awayTeamName: awayTeams.name,
    groupLabel: groups.label,
    stage: matches.stage,
    roundNumber: matches.roundNumber,
    courtName: courts.name
  }).from(courtAssignments)
    .innerJoin(matches, eq(matches.id, courtAssignments.matchId))
    .innerJoin(courts, eq(courts.id, courtAssignments.courtId))
    .leftJoin(groups, eq(groups.id, matches.groupId))
    .innerJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .innerJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .where(and(
      eq(matches.tournamentId, tournament.id),
      inArray(matches.stage, openMatchStages[tournament.currentStage]),
      eq(matches.resultType, "unplayed"),
      isNull(courtAssignments.releasedAt)
    ))
    .orderBy(asc(matches.sequence));

  // Knockout matches have no group or round, so they show their stage instead.
  const games = rows.map(({ groupLabel, stage, ...game }) => ({ ...game, group: groupLabel ?? matchStageLabels[stage] }));
  return { tournamentName: tournament.name, games };
}
