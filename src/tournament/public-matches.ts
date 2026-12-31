import "server-only";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/src/db";
import { groups, matches, matchSets, teams } from "@/src/db/schema";
import { loadGroupMatches } from "@/src/tournament/group-matches";
import { loadGroupPlan } from "@/src/tournament/group-plan";
import type { SetScore } from "@/src/tournament/group-scoring";
import { loadKnockout } from "@/src/tournament/knockout";
import type { Transaction } from "@/src/tournament/setup";
import { matchStageLabels } from "@/src/tournament/stage-labels";

/** Public data: never add internal IDs here. */
export type PublicMatch = {
  /** The group, or the stage name of a knockout match. */
  group: string;
  roundNumber: number | null;
  homeTeamName: string;
  awayTeamName: string;
  sets: SetScore[] | null;
  forfeit: boolean;
  /** Set only while the match is assigned and has no result. */
  courtName: string | null;
};

type LoadedMatch = Pick<PublicMatch, "homeTeamName" | "awayTeamName" | "sets"> & {
  resultType: "unplayed" | "normal" | "forfeit";
  assignment: { courtName: string; active: boolean } | null;
};

const toPublicMatch = (match: LoadedMatch, group: string, roundNumber: number | null): PublicMatch => ({
  group,
  roundNumber,
  homeTeamName: match.homeTeamName,
  awayTeamName: match.awayTeamName,
  sets: match.sets,
  forfeit: match.resultType === "forfeit",
  courtName: match.resultType === "unplayed" && match.assignment?.active ? match.assignment.courtName : null
});

/** The group matches as they would be created now. Only a complete group of five has a refereeing team (D-33). */
async function loadPlannedRounds(executor: Database | Transaction, tournamentId: string) {
  return (await loadGroupPlan(executor, tournamentId)).filter((round) => round.matches.length > 0).map((round) => ({
    roundNumber: round.roundNumber,
    matches: round.matches.map(({ group, home, away }): PublicMatch => ({
      group, roundNumber: round.roundNumber, homeTeamName: home.name, awayTeamName: away.name, sets: null, forfeit: false, courtName: null
    })),
    refereeing: round.byes.filter(({ group }) => round.matches.filter((match) => match.group === group).length === 2)
      .map(({ group, team }) => ({ group: group as string, teamName: team.name }))
  }));
}

/** Every match of the current tournament, planned ones during preparation: group matches by round, then the knockout matches that exist so far. */
export async function loadPublicMatches(executor: Database | Transaction) {
  const group = await loadGroupMatches(executor);
  const knockout = await loadKnockout(executor);
  if (!group || !knockout) return null;
  const started = group.tournament.currentStage !== "setup";
  return {
    started,
    rounds: !started ? await loadPlannedRounds(executor, group.tournament.id) : group.rounds.map(({ roundNumber, matches: roundMatches, byes }) => ({
      roundNumber,
      matches: roundMatches.map((match) => toPublicMatch(match, match.group, roundNumber)),
      refereeing: byes
    })),
    knockout: [...knockout.semifinals, knockout.final, knockout.thirdPlace]
      .filter((match) => match !== null).map((match) => toPublicMatch(match, match.name, null))
  };
}

/** The latest saved results, newest first. A corrected result counts as saved again. */
export async function loadRecentResults(executor: Database | Transaction, tournamentId: string, limit = 5): Promise<PublicMatch[]> {
  const homeTeams = alias(teams, "recent_home_team");
  const awayTeams = alias(teams, "recent_away_team");
  const rows = await executor.select({
    id: matches.id,
    stage: matches.stage,
    groupLabel: groups.label,
    roundNumber: matches.roundNumber,
    resultType: matches.resultType,
    homeTeamName: homeTeams.name,
    awayTeamName: awayTeams.name
  }).from(matches)
    .leftJoin(groups, eq(groups.id, matches.groupId))
    .innerJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .innerJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .where(and(eq(matches.tournamentId, tournamentId), ne(matches.resultType, "unplayed")))
    .orderBy(desc(matches.updatedAt), desc(matches.sequence))
    .limit(limit);
  if (rows.length === 0) return [];
  const sets = await executor.select({ matchId: matchSets.matchId, homePoints: matchSets.homePoints, awayPoints: matchSets.awayPoints })
    .from(matchSets).where(inArray(matchSets.matchId, rows.map((row) => row.id))).orderBy(asc(matchSets.setNumber));
  return rows.map(({ id, stage, groupLabel, roundNumber, ...match }) => toPublicMatch({
    ...match,
    sets: sets.filter((set) => set.matchId === id).map(({ homePoints, awayPoints }) => ({ homePoints, awayPoints })),
    assignment: null
  }, groupLabel ?? matchStageLabels[stage], roundNumber));
}
