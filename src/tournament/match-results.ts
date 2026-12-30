import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { matches, matchSets, type Match } from "@/src/db/schema";
import { releaseMatchAssignment } from "@/src/tournament/court-assignments";
import { countSetsWon, type SetScore } from "@/src/tournament/group-scoring";
import type { Transaction } from "@/src/tournament/setup";

/**
 * Stores or replaces one validated result and releases its court. The caller owns the locked transaction and
 * passes the match stages that are open. Returns the reason when nothing was written, or null on success.
 */
export async function storeMatchResult(tx: Transaction, { tournamentId, matchId, stages, score, replaceExisting }: {
  tournamentId: string;
  matchId: string;
  stages: Match["stage"][];
  score: SetScore[];
  replaceExisting: boolean;
}): Promise<string | null> {
  const [match] = await tx.select({ resultType: matches.resultType, homeTeamId: matches.homeTeamId, awayTeamId: matches.awayTeamId })
    .from(matches)
    .where(and(eq(matches.id, matchId), eq(matches.tournamentId, tournamentId), inArray(matches.stage, stages)))
    .limit(1);
  if (!match) return "That match could not be found in the open stage. Results of earlier stages are locked. Reload and try again.";
  if (!match.homeTeamId || !match.awayTeamId) return "This match must have both teams before a result can be saved.";
  if (match.resultType === "forfeit") return "This match is recorded as a forfeit, so set scores cannot be entered.";
  if (match.resultType === "normal" && !replaceExisting) {
    return "This match already has a saved result, so nothing was changed. Compare it with your scores before replacing it.";
  }

  const won = countSetsWon(score);
  const winnerTeamId = won.home === won.away ? null : won.home > won.away ? match.homeTeamId : match.awayTeamId;
  await tx.delete(matchSets).where(eq(matchSets.matchId, matchId));
  await tx.insert(matchSets).values(score.map((set, index) => ({ matchId, setNumber: index + 1, ...set })));
  await tx.update(matches).set({ resultType: "normal", winnerTeamId, updatedAt: new Date() }).where(eq(matches.id, matchId));
  await releaseMatchAssignment(tx, matchId);
  return null;
}
