import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/src/db";
import { courts, lotDecisions, matches, placements, teamGroups, teams, tournaments } from "@/src/db/schema";
import { resetOptions, type ResetKind } from "@/src/tournament/reset-options";
import { withLockedTournament, type ActionResult } from "@/src/tournament/setup";

/** What the current tournament holds, so that a confirmation can name what is lost. */
export async function loadResetSummary() {
  const [tournament] = await db.select({ id: tournaments.id, name: tournaments.name, currentStage: tournaments.currentStage })
    .from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
  if (!tournament) return null;
  const count = sql<number>`count(*)::int`;
  const [[teamRow], [courtRow], [matchRow]] = await Promise.all([
    db.select({ count }).from(teams).where(eq(teams.tournamentId, tournament.id)),
    db.select({ count }).from(courts).where(eq(courts.tournamentId, tournament.id)),
    db.select({ count, results: sql<number>`count(*) filter (where ${matches.resultType} <> 'unplayed')::int` }).from(matches).where(eq(matches.tournamentId, tournament.id))
  ]);
  return { ...tournament, teams: teamRow?.count ?? 0, courts: courtRow?.count ?? 0, matches: matchRow?.count ?? 0, results: matchRow?.results ?? 0 };
}

/**
 * Deletes data for good and returns the tournament to preparation (FR-11), in any stage. `tournamentId` is the
 * tournament the organizer confirmed, so an outdated page can never reset a newer one.
 */
export async function resetTournament(kind: ResetKind, tournamentId: string): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    if (tournament.id !== tournamentId) return { ok: false, message: "The current tournament changed since this page was loaded, so nothing was reset. Reload and check it before trying again." };
    const message = resetOptions.find((option) => option.kind === kind)!.done;

    if (kind === "everything") {
      // Everything else belongs to the tournament and is deleted with it.
      await tx.delete(tournaments).where(eq(tournaments.id, tournament.id));
      return { ok: true, message };
    }
    // Matches first: their set scores and court assignments are deleted with them.
    await tx.delete(matches).where(eq(matches.tournamentId, tournament.id));
    await tx.delete(lotDecisions).where(eq(lotDecisions.tournamentId, tournament.id));
    await tx.delete(placements).where(eq(placements.tournamentId, tournament.id));
    const ownTeams = eq(teams.tournamentId, tournament.id);
    if (kind === "groups") await tx.delete(teamGroups).where(inArray(teamGroups.teamId, tx.select({ id: teams.id }).from(teams).where(ownTeams)));
    if (kind === "teams") await tx.delete(teams).where(ownTeams);
    await tx.update(tournaments).set({ currentStage: "setup", updatedAt: new Date() }).where(eq(tournaments.id, tournament.id));
    return { ok: true, message };
  });
}
