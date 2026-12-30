import "server-only";
import { db, type Database } from "@/src/db";
import { loadGroupMatches } from "@/src/tournament/group-matches";
import { validateGroupScore } from "@/src/tournament/group-scoring";
import { storeMatchResult } from "@/src/tournament/match-results";
import { getClearedLotNotice } from "@/src/tournament/qualification";
import { clearObsoleteLotOutcomes } from "@/src/tournament/semifinals";
import { withLockedTournament, type ActionResult, type Transaction } from "@/src/tournament/setup";

const failure = (message: string): ActionResult => ({ ok: false, message });

/**
 * Saves or corrects one group result and releases its court, all under the current-tournament lock.
 * `replaceExisting` states whether the organizer is knowingly correcting a saved result.
 */
export async function saveGroupResult(matchId: string, scoreValue: unknown, replaceExisting: boolean): Promise<ActionResult> {
  const validated = validateGroupScore(scoreValue);
  if (!validated.ok) return failure(validated.message);

  return withLockedTournament(async (tx, tournament) => {
    const error = await storeMatchResult(tx, { tournamentId: tournament.id, matchId, stages: ["groups"], score: validated.score, replaceExisting });
    if (error) return failure(error);
    const cleared = await clearObsoleteLotOutcomes(tx, tournament.id);
    return { ok: true, message: "Result saved.", ...getClearedLotNotice(cleared) };
  }, false, "groups", "Group results can be entered or corrected only during the group stage.");
}

/** Public data: standings and completed group results of the current tournament. Never add internal IDs here. */
export async function loadPublicStandings(executor: Database | Transaction = db) {
  const data = await loadGroupMatches(executor);
  if (!data) return null;
  const started = data.tournament.currentStage !== "setup";
  const completed = data.rounds.flatMap((round) => round.matches.flatMap((match) => match.sets ? [{
    group: match.group,
    roundNumber: round.roundNumber,
    homeTeamName: match.homeTeamName,
    awayTeamName: match.awayTeamName,
    forfeit: match.resultType === "forfeit",
    sets: match.sets
  }] : []));
  return {
    tournamentName: data.tournament.name,
    started,
    // Teams and groups can still change during preparation, so they are not published yet.
    groups: (started ? data.standings : []).map(({ group, provisional, rows }) => ({
      group,
      provisional,
      rows: rows.map((row) => ({
        teamName: row.teamName, rank: row.rank, tied: row.tied, byLot: row.byLot, played: row.played, wins: row.wins, draws: row.draws, losses: row.losses,
        pointsFor: row.pointsFor, pointsAgainst: row.pointsAgainst, difference: row.difference, tablePoints: row.tablePoints
      })),
      results: completed.filter((match) => match.group === group)
    }))
  };
}
