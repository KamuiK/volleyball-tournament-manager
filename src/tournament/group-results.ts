import "server-only";
import { and, eq } from "drizzle-orm";
import { matches, matchSets } from "@/src/db/schema";
import { releaseMatchAssignment } from "@/src/tournament/court-assignments";
import { loadGroupMatches } from "@/src/tournament/group-matches";
import { countSetsWon, validateGroupScore } from "@/src/tournament/group-scoring";
import { clearObsoleteLotOutcomes } from "@/src/tournament/semifinals";
import { withLockedTournament, type ActionResult } from "@/src/tournament/setup";

const failure = (message: string): ActionResult => ({ ok: false, message });

/**
 * Saves or corrects one group result and releases its court, all under the current-tournament lock.
 * `replaceExisting` states whether the organizer is knowingly correcting a saved result.
 */
export async function saveGroupResult(matchId: string, scoreValue: unknown, replaceExisting: boolean): Promise<ActionResult> {
  const validated = validateGroupScore(scoreValue);
  if (!validated.ok) return failure(validated.message);
  const { score } = validated;

  return withLockedTournament(async (tx, tournament) => {
    const [match] = await tx.select({ resultType: matches.resultType, homeTeamId: matches.homeTeamId, awayTeamId: matches.awayTeamId })
      .from(matches)
      .where(and(eq(matches.id, matchId), eq(matches.tournamentId, tournament.id), eq(matches.stage, "groups")))
      .limit(1);
    if (!match) return failure("That group match could not be found in the current tournament. Reload and try again.");
    if (!match.homeTeamId || !match.awayTeamId) return failure("This match must have both teams before a result can be saved.");
    if (match.resultType === "forfeit") return failure("This match is recorded as a forfeit, so set scores cannot be entered.");
    if (match.resultType === "normal" && !replaceExisting) {
      return failure("This match already has a saved result, so nothing was changed. Compare it with your scores before replacing it.");
    }

    const won = countSetsWon(score);
    const winnerTeamId = won.home === won.away ? null : won.home > won.away ? match.homeTeamId : match.awayTeamId;
    await tx.delete(matchSets).where(eq(matchSets.matchId, matchId));
    await tx.insert(matchSets).values(score.map((set, index) => ({ matchId, setNumber: index + 1, ...set })));
    await tx.update(matches).set({ resultType: "normal", winnerTeamId, updatedAt: new Date() }).where(eq(matches.id, matchId));
    await releaseMatchAssignment(tx, matchId);
    const cleared = await clearObsoleteLotOutcomes(tx, tournament.id);
    return {
      ok: true,
      message: "Result saved.",
      ...(cleared.length > 0 && { notice: `The recorded lot outcome for ${cleared.join(" and ")} was deleted because this result changed the tie.` })
    };
  }, false, "groups", "Group results can be entered or corrected only during the group stage.");
}

/** Public data: standings and completed group results of the current tournament. Never add internal IDs here. */
export async function loadPublicStandings() {
  const data = await loadGroupMatches();
  if (!data) return null;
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
    started: data.tournament.currentStage !== "setup",
    groups: data.standings.map(({ group, provisional, rows }) => ({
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
