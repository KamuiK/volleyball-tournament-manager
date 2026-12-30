import "server-only";
import { and, asc, eq, inArray, max, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Database } from "@/src/db";
import { courtAssignments, courts, matches, matchSets, teams, tournaments } from "@/src/db/schema";
import { buildBracket, getFinalStatus, getLoser, type KnockoutResult } from "@/src/tournament/bracket";
import { loadCourtAvailability } from "@/src/tournament/court-availability";
import type { SetScore } from "@/src/tournament/group-scoring";
import { validateKnockoutScore } from "@/src/tournament/knockout-scoring";
import { storeMatchResult } from "@/src/tournament/match-results";
import { getPlacements, type ConfirmedPlacement } from "@/src/tournament/placements";
import { withLockedTournament, type ActionResult, type Transaction } from "@/src/tournament/setup";
import { openMatchStages } from "@/src/tournament/stage-labels";

type KnockoutMatch = KnockoutResult & { id: string; assignment: { courtId: string; courtName: string; active: boolean } | null };

const failure = (message: string): ActionResult => ({ ok: false, message });

/** Semifinals, final, and third-place match in sequence order. Pass the transaction when a write depends on them. */
async function loadKnockoutMatches(executor: Database | Transaction, tournamentId: string): Promise<KnockoutMatch[]> {
  const homeTeams = alias(teams, "knockout_home_team");
  const awayTeams = alias(teams, "knockout_away_team");
  const rows = await executor.select({
    id: matches.id,
    stage: matches.stage,
    resultType: matches.resultType,
    homeTeamId: matches.homeTeamId,
    homeTeamName: homeTeams.name,
    awayTeamId: matches.awayTeamId,
    awayTeamName: awayTeams.name,
    winnerTeamId: matches.winnerTeamId,
    homePoints: matchSets.homePoints,
    awayPoints: matchSets.awayPoints,
    courtId: courts.id,
    courtName: courts.name,
    assignmentActive: sql<boolean>`${courtAssignments.id} is not null and ${courtAssignments.releasedAt} is null`.as("assignment_active")
  }).from(matches)
    .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
    .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
    .leftJoin(matchSets, eq(matchSets.matchId, matches.id))
    .leftJoin(courtAssignments, eq(courtAssignments.matchId, matches.id))
    .leftJoin(courts, eq(courts.id, courtAssignments.courtId))
    .where(and(eq(matches.tournamentId, tournamentId), inArray(matches.stage, ["semifinals", "final", "third_place"])))
    .orderBy(asc(matches.sequence), asc(matchSets.setNumber));

  const byId = new Map<string, KnockoutMatch>();
  for (const { homePoints, awayPoints, courtId, courtName, assignmentActive, stage, ...row } of rows) {
    const match = byId.get(row.id) ?? {
      ...row,
      stage: stage === "final" || stage === "third_place" ? stage : "semifinals" as const,
      sets: null,
      assignment: courtId && courtName ? { courtId, courtName, active: assignmentActive } : null
    };
    if (row.resultType !== "unplayed" && homePoints !== null && awayPoints !== null) {
      const sets: SetScore[] = match.sets ?? [];
      sets.push({ homePoints, awayPoints });
      match.sets = sets;
    }
    byId.set(row.id, match);
  }
  return [...byId.values()];
}

/**
 * Saves or corrects one knockout result while its stage is open, and releases its court.
 * `replaceExisting` states whether the organizer is knowingly correcting a saved result.
 */
export async function saveKnockoutResult(matchId: string, scoreValue: unknown, replaceExisting: boolean): Promise<ActionResult> {
  const validated = validateKnockoutScore(scoreValue);
  if (!validated.ok) return failure(validated.message);
  return withLockedTournament(async (tx, tournament) => {
    const stages = openMatchStages[tournament.currentStage].filter((stage) => stage !== "groups");
    if (stages.length === 0) return failure("Knockout results can be entered or corrected only while their stage is open.");
    const error = await storeMatchResult(tx, { tournamentId: tournament.id, matchId, stages, score: validated.score, replaceExisting });
    return error ? failure(error) : { ok: true, message: "Result saved." };
  });
}

async function getNextSequence(tx: Transaction, tournamentId: string) {
  const [last] = await tx.select({ sequence: max(matches.sequence) }).from(matches).where(eq(matches.tournamentId, tournamentId));
  return (last?.sequence ?? 0) + 1;
}

/** Creates the match between the semifinal losers. Both semifinals must be decided and locked. */
async function createThirdPlaceMatch(tx: Transaction, tournamentId: string, knockoutMatches: KnockoutMatch[]) {
  const [home, away] = knockoutMatches.filter((match) => match.stage === "semifinals").map(getLoser);
  if (!home || !away) throw new Error("The semifinal losers are unknown.");
  await tx.insert(matches).values({
    tournamentId,
    stage: "third_place",
    isThirdPlace: true,
    sequence: await getNextSequence(tx, tournamentId),
    homeTeamId: home.teamId,
    awayTeamId: away.teamId
  });
}

/**
 * Locks the semifinals and creates the final, and the third-place match if enabled, in one transaction. This cannot be reversed, so the organizer's
 * confirmed finalists (winners of semifinals 1 and 2) must match the ones calculated here.
 */
export async function startFinalStage(confirmedTeamIds: string[]): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    const knockoutMatches = await loadKnockoutMatches(tx, tournament.id);
    if (knockoutMatches.some((match) => match.stage === "final")) return failure("The final already exists for this tournament. Reload the page.");
    const { blockers, finalists } = getFinalStatus(knockoutMatches);
    if (!finalists) return failure(`The final stage cannot start yet. ${blockers.join(" ")}`);
    const [home, away] = finalists;
    if (confirmedTeamIds.length !== 2 || confirmedTeamIds[0] !== home.teamId || confirmedTeamIds[1] !== away.teamId) {
      return failure("The finalists changed since this page was loaded. Check the final pairing and confirm again.");
    }

    await tx.update(tournaments).set({ currentStage: "final_stage", updatedAt: new Date() }).where(eq(tournaments.id, tournament.id));
    await tx.insert(matches).values({
      tournamentId: tournament.id,
      stage: "final",
      sequence: await getNextSequence(tx, tournament.id),
      homeTeamId: home.teamId,
      awayTeamId: away.teamId
    });
    if (tournament.thirdPlaceEnabled) await createThirdPlaceMatch(tx, tournament.id, knockoutMatches);
    return { ok: true, message: "Final stage started. Semifinal results are now locked." };
  }, false, "semifinals", "The final stage can be started only from the semifinals.");
}

/**
 * Turns the third-place match on or off until finalization (FR-08). In the final stage this creates or deletes the
 * match itself; deleting it also removes its court assignment. `discardResult` confirms the loss of a saved result.
 */
export async function setThirdPlaceEnabled(enabled: boolean, discardResult: boolean): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    if (tournament.currentStage === "finalized") return failure("The tournament is finalized, so the third-place match can no longer be changed.");
    if (tournament.thirdPlaceEnabled === enabled) return { ok: true, message: `The third-place match is already ${enabled ? "on" : "off"}.` };
    if (enabled) {
      if (tournament.currentStage === "final_stage") await createThirdPlaceMatch(tx, tournament.id, await loadKnockoutMatches(tx, tournament.id));
    } else {
      const isThirdPlaceMatch = and(eq(matches.tournamentId, tournament.id), eq(matches.stage, "third_place"));
      const [completed] = await tx.select({ id: matches.id }).from(matches).where(and(isThirdPlaceMatch, ne(matches.resultType, "unplayed"))).limit(1);
      if (completed && !discardResult) return failure("The third-place match has a saved result, so nothing was changed. Check the result and confirm that it should be discarded.");
      await tx.delete(matches).where(isThirdPlaceMatch);
    }
    await tx.update(tournaments).set({ thirdPlaceEnabled: enabled, updatedAt: new Date() }).where(eq(tournaments.id, tournament.id));
    return { ok: true, message: `Third-place match turned ${enabled ? "on" : "off"}.` };
  });
}

/**
 * Locks the final stage. This cannot be reversed, so the placements the organizer confirmed must match the ones
 * calculated here.
 */
export async function finalizeTournament(confirmed: ConfirmedPlacement[]): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    const { rows, blockers } = getPlacements(await loadKnockoutMatches(tx, tournament.id), tournament.thirdPlaceEnabled);
    if (blockers.length > 0) return failure(`The tournament cannot be finalized yet. ${blockers.join(" ")}`);
    if (confirmed.length !== rows.length || rows.some((row, index) => row.place !== confirmed[index]?.place || row.team?.teamId !== confirmed[index]?.teamId)) {
      return failure("The placements changed since this page was loaded. Check them and confirm again.");
    }
    await tx.update(tournaments).set({ currentStage: "finalized", updatedAt: new Date() }).where(eq(tournaments.id, tournament.id));
    return { ok: true, message: "Tournament finalized. All results are now locked." };
  }, false, "final_stage", "The tournament can be finalized only from the final stage.");
}

async function loadCurrentKnockout(executor: Database | Transaction) {
  const [tournament] = await executor.select().from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
  return tournament ? { tournament, matches: await loadKnockoutMatches(executor, tournament.id) } : null;
}

/** Organizer data for the knockout page. Pass a transaction to read everything from one snapshot. */
export async function loadKnockout(executor: Database | Transaction = db) {
  const current = await loadCurrentKnockout(executor);
  if (!current) return null;
  const { tournament } = current;
  const toRow = (match: KnockoutMatch, label: string, name: string) => ({
    id: match.id,
    label,
    name,
    open: openMatchStages[tournament.currentStage].includes(match.stage),
    homeTeamName: match.homeTeamName ?? "Unknown team",
    awayTeamName: match.awayTeamName ?? "Unknown team",
    resultType: match.resultType,
    sets: match.sets,
    assignment: match.assignment
  });
  const final = current.matches.find((match) => match.stage === "final");
  const thirdPlace = current.matches.find((match) => match.stage === "third_place");
  return {
    tournament,
    semifinals: current.matches.filter((match) => match.stage === "semifinals").map((match, index) => toRow(match, `SF${index + 1}`, `Semifinal ${index + 1}`)),
    final: final ? toRow(final, "Final", "Final") : null,
    thirdPlace: thirdPlace ? toRow(thirdPlace, "3rd place", "Third-place match") : null,
    placements: getPlacements(current.matches, tournament.thirdPlaceEnabled),
    finalStatus: getFinalStatus(current.matches),
    bracket: buildBracket(current.matches, tournament.thirdPlaceEnabled),
    courts: await loadCourtAvailability(tournament.id, executor)
  };
}

/** Public data: the bracket and placements of the current tournament. Never add internal IDs here. */
export async function loadPublicBracket(executor: Database | Transaction = db) {
  const current = await loadCurrentKnockout(executor);
  if (!current) return null;
  const { tournament } = current;
  const { rows, differences } = getPlacements(current.matches, tournament.thirdPlaceEnabled);
  return {
    tournamentName: tournament.name,
    ...buildBracket(current.matches, tournament.thirdPlaceEnabled),
    placements: {
      finalized: tournament.currentStage === "finalized",
      thirdPlaceEnabled: tournament.thirdPlaceEnabled,
      rows: rows.map(({ place, joint, team }) => ({ place, joint, teamName: team?.teamName ?? null })),
      differences
    }
  };
}
