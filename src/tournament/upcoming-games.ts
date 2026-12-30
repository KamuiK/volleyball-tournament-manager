import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/src/db";
import { courtAssignments, courts, groups, matches, teams, tournaments } from "@/src/db/schema";

/** Public data: assigned, uncompleted group matches of the current tournament. Never add internal IDs here. */
export async function loadUpcomingGames() {
  const [tournament] = await db.select({ id: tournaments.id, name: tournaments.name })
    .from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
  if (!tournament) return null;

  const homeTeams = alias(teams, "upcoming_home_team");
  const awayTeams = alias(teams, "upcoming_away_team");
  const games = await db.select({
    homeTeamName: homeTeams.name,
    awayTeamName: awayTeams.name,
    group: groups.label,
    roundNumber: matches.roundNumber,
    courtName: courts.name
  }).from(courtAssignments)
    .innerJoin(matches, eq(matches.id, courtAssignments.matchId))
    .innerJoin(courts, eq(courts.id, courtAssignments.courtId))
    .innerJoin(groups, eq(groups.id, matches.groupId))
    .innerJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .innerJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .where(and(
      eq(matches.tournamentId, tournament.id),
      eq(matches.stage, "groups"),
      eq(matches.resultType, "unplayed"),
      isNull(courtAssignments.releasedAt)
    ))
    .orderBy(asc(matches.sequence));

  return { tournamentName: tournament.name, games };
}
