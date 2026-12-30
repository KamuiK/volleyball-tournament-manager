import "server-only";
import { and, eq, max } from "drizzle-orm";
import { lotDecisions, matches, tournaments } from "@/src/db/schema";
import { loadGroupTables } from "@/src/tournament/group-tables";
import { getQualificationTie, getSemifinalStatus } from "@/src/tournament/qualification";
import { withLockedTournament, type ActionResult, type Transaction } from "@/src/tournament/setup";

const failure = (message: string): ActionResult => ({ ok: false, message });

/**
 * Records the order drawn for the tie that affects qualification. Scores are never changed.
 * `replaceExisting` states whether the organizer is knowingly changing a recorded outcome.
 */
export async function saveLotOutcome(groupLabel: string, orderedTeamIds: string[], replaceExisting: boolean): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    const table = (await loadGroupTables(tx, tournament.id)).find((item) => item.group === groupLabel);
    if (!table) return failure("That group could not be found in the current tournament. Reload and try again.");
    if (table.matchCount === 0 || table.openMatches > 0) return failure(`Complete every ${groupLabel} match before recording a lot outcome.`);
    const tie = getQualificationTie(table.rows);
    if (!tie) return failure(`${groupLabel} has no tie that needs a lot outcome.`);
    if (tie.resolved && !replaceExisting) return failure(`A lot outcome for ${groupLabel} is already recorded, so nothing was changed. Compare it with your order before replacing it.`);
    const sameTeams = orderedTeamIds.length === tie.teams.length && tie.teams.every((team) => orderedTeamIds.includes(team.teamId));
    if (!sameTeams) return failure("The order must contain each tied team exactly once. Check the tied teams and try again.");

    await tx.delete(lotDecisions).where(and(eq(lotDecisions.tournamentId, tournament.id), eq(lotDecisions.groupId, table.id)));
    await tx.insert(lotDecisions).values(orderedTeamIds.map((teamId, index) => ({
      tournamentId: tournament.id, groupId: table.id, rankPosition: tie.firstRank + index, teamId, lotRank: index + 1
    })));
    return { ok: true, message: `Lot outcome for ${groupLabel} saved.` };
  }, false, "groups", "Lot outcomes can be recorded or changed only during the group stage.");
}

/**
 * Deletes a recorded lot outcome once a corrected result means it no longer matches the tie it was drawn for.
 * Returns the affected groups.
 */
export async function clearObsoleteLotOutcomes(tx: Transaction, tournamentId: string): Promise<string[]> {
  const cleared: string[] = [];
  for (const table of await loadGroupTables(tx, tournamentId)) {
    if (table.rows.some((row) => row.byLot)) continue;
    const deleted = await tx.delete(lotDecisions).where(and(eq(lotDecisions.tournamentId, tournamentId), eq(lotDecisions.groupId, table.id))).returning({ id: lotDecisions.id });
    if (deleted.length > 0) cleared.push(table.group);
  }
  return cleared;
}

/**
 * Locks the group stage and creates both semifinals in one transaction. This cannot be reversed, so the
 * organizer's confirmed qualifiers (A1, B2, B1, A2) must match the ones calculated here.
 */
export async function startSemifinals(confirmedTeamIds: string[]): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    const { blockers, pairings } = getSemifinalStatus(await loadGroupTables(tx, tournament.id));
    if (!pairings) return failure(`The semifinals cannot start yet. ${blockers.join(" ")}`);
    const teamIds = pairings.flatMap(({ home, away }) => [home.teamId, away.teamId]);
    if (teamIds.length !== confirmedTeamIds.length || teamIds.some((teamId, index) => teamId !== confirmedTeamIds[index])) {
      return failure("The qualified teams changed since this page was loaded. Check the semifinal pairings and confirm again.");
    }
    const [existing] = await tx.select({ id: matches.id }).from(matches)
      .where(and(eq(matches.tournamentId, tournament.id), eq(matches.stage, "semifinals"))).limit(1);
    if (existing) return failure("Semifinal matches already exist for this tournament. Reload the page.");

    const [last] = await tx.select({ sequence: max(matches.sequence) }).from(matches).where(eq(matches.tournamentId, tournament.id));
    await tx.update(tournaments).set({ currentStage: "semifinals", updatedAt: new Date() }).where(eq(tournaments.id, tournament.id));
    await tx.insert(matches).values(pairings.map(({ home, away }, index) => ({
      tournamentId: tournament.id,
      stage: "semifinals" as const,
      sequence: (last?.sequence ?? 0) + index + 1,
      homeTeamId: home.teamId,
      awayTeamId: away.teamId
    })));
    return { ok: true, message: "Semifinals started. Group results and standings are now locked." };
  }, false, "groups", "The semifinals can be started only from the group stage.");
}
