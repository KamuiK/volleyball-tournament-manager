import "server-only";
import type { SetScore } from "@/src/tournament/group-scoring";
import { storeMatchResult } from "@/src/tournament/match-results";
import { getClearedLotNotice } from "@/src/tournament/qualification";
import { clearObsoleteLotOutcomes } from "@/src/tournament/semifinals";
import { withLockedTournament, type ActionResult } from "@/src/tournament/setup";
import { openMatchStages } from "@/src/tournament/stage-labels";

/**
 * Records that one team forfeits one match (FR-09): the opponent wins 21–0, 21–0 and the court is released.
 * `replaceExisting` states whether the organizer is knowingly replacing a saved result.
 */
export async function saveForfeit(matchId: string, forfeitingSide: "home" | "away", replaceExisting: boolean): Promise<ActionResult> {
  const set: SetScore = forfeitingSide === "home" ? { homePoints: 0, awayPoints: 21 } : { homePoints: 21, awayPoints: 0 };
  return withLockedTournament(async (tx, tournament) => {
    const stages = openMatchStages[tournament.currentStage];
    if (stages.length === 0) return { ok: false, message: "Forfeits can be recorded only while the stage of the match is open." };
    const error = await storeMatchResult(tx, { tournamentId: tournament.id, matchId, stages, score: [set, set], resultType: "forfeit", replaceExisting });
    if (error) return { ok: false, message: error };
    const cleared = stages.includes("groups") ? await clearObsoleteLotOutcomes(tx, tournament.id) : [];
    return { ok: true, message: "Forfeit saved.", ...getClearedLotNotice(cleared) };
  });
}
