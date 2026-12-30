import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { Database } from "@/src/db";
import { groups, lotDecisions, matches, matchSets, teamGroups, teams } from "@/src/db/schema";
import type { SetScore } from "@/src/tournament/group-scoring";
import type { QualificationGroup } from "@/src/tournament/qualification";
import type { Transaction } from "@/src/tournament/setup";
import { calculateGroupStandings } from "@/src/tournament/standings";

/** Group standings from saved results and lot outcomes. Pass the transaction when a write depends on them. */
export async function loadGroupTables(executor: Database | Transaction, tournamentId: string): Promise<(QualificationGroup & { id: string })[]> {
  const groupRows = await executor.select({ id: groups.id, label: groups.label }).from(groups)
    .where(eq(groups.tournamentId, tournamentId)).orderBy(asc(groups.label));
  const teamRows = await executor.select({ id: teams.id, name: teams.name, groupId: teamGroups.groupId }).from(teams)
    .innerJoin(teamGroups, eq(teamGroups.teamId, teams.id))
    .where(eq(teams.tournamentId, tournamentId)).orderBy(asc(teams.createdAt), asc(teams.id));
  const setRows = await executor.select({
    matchId: matches.id,
    groupId: matches.groupId,
    resultType: matches.resultType,
    homeTeamId: matches.homeTeamId,
    awayTeamId: matches.awayTeamId,
    homePoints: matchSets.homePoints,
    awayPoints: matchSets.awayPoints
  }).from(matches).leftJoin(matchSets, eq(matchSets.matchId, matches.id))
    .where(and(eq(matches.tournamentId, tournamentId), eq(matches.stage, "groups")))
    .orderBy(asc(matches.sequence), asc(matchSets.setNumber));
  const lotRows = await executor.select({ groupId: lotDecisions.groupId, rank: lotDecisions.rankPosition, teamId: lotDecisions.teamId })
    .from(lotDecisions).where(eq(lotDecisions.tournamentId, tournamentId));

  const matchesById = new Map<string, { groupId: string | null; resultType: string; homeTeamId: string | null; awayTeamId: string | null; sets: SetScore[] }>();
  for (const { matchId, homePoints, awayPoints, ...match } of setRows) {
    const entry = matchesById.get(matchId) ?? { ...match, sets: [] };
    if (homePoints !== null && awayPoints !== null) entry.sets.push({ homePoints, awayPoints });
    matchesById.set(matchId, entry);
  }

  return groupRows.map((group) => {
    const groupMatches = [...matchesById.values()].filter((match) => match.groupId === group.id)
      .map((match) => ({ ...match, sets: match.resultType !== "unplayed" && match.sets.length === 2 ? match.sets : null }));
    return {
      id: group.id,
      group: group.label,
      matchCount: groupMatches.length,
      openMatches: groupMatches.filter((match) => match.sets === null).length,
      rows: calculateGroupStandings(
        teamRows.filter((team) => team.groupId === group.id),
        groupMatches,
        lotRows.filter((lot) => lot.groupId === group.id)
      )
    };
  });
}
