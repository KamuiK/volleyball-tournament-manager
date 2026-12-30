import "server-only";
import { and, asc, eq, inArray, max, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Database } from "@/src/db";
import { courtAssignments, courts, matches, matchSets, teams, tournaments } from "@/src/db/schema";
import { buildBracket, getFinalStatus, type KnockoutResult } from "@/src/tournament/bracket";
import { loadCourtAvailability } from "@/src/tournament/court-availability";
import type { SetScore } from "@/src/tournament/group-scoring";
import { validateKnockoutScore } from "@/src/tournament/knockout-scoring";
import { storeMatchResult } from "@/src/tournament/match-results";
import { withLockedTournament, type ActionResult, type Transaction } from "@/src/tournament/setup";
import { openMatchStages } from "@/src/tournament/stage-labels";

type KnockoutMatch = KnockoutResult & { id: string; assignment: { courtId: string; courtName: string; active: boolean } | null };

const failure = (message: string): ActionResult => ({ ok: false, message });

/** Semifinals and final in sequence order. Pass the transaction when a write depends on them. */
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
    .where(and(eq(matches.tournamentId, tournamentId), inArray(matches.stage, ["semifinals", "final"])))
    .orderBy(asc(matches.sequence), asc(matchSets.setNumber));

  const byId = new Map<string, KnockoutMatch>();
  for (const { homePoints, awayPoints, courtId, courtName, assignmentActive, stage, ...row } of rows) {
    const match = byId.get(row.id) ?? {
      ...row,
      stage: stage === "final" ? "final" as const : "semifinals" as const,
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

/**
 * Locks the semifinals and creates the final in one transaction. This cannot be reversed, so the organizer's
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

    const [last] = await tx.select({ sequence: max(matches.sequence) }).from(matches).where(eq(matches.tournamentId, tournament.id));
    await tx.update(tournaments).set({ currentStage: "final_stage", updatedAt: new Date() }).where(eq(tournaments.id, tournament.id));
    await tx.insert(matches).values({
      tournamentId: tournament.id,
      stage: "final",
      sequence: (last?.sequence ?? 0) + 1,
      homeTeamId: home.teamId,
      awayTeamId: away.teamId
    });
    return { ok: true, message: "Final stage started. Semifinal results are now locked." };
  }, false, "semifinals", "The final stage can be started only from the semifinals.");
}

async function loadCurrentKnockout() {
  const [tournament] = await db.select().from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
  return tournament ? { tournament, matches: await loadKnockoutMatches(db, tournament.id) } : null;
}

/** Organizer data for the knockout page. */
export async function loadKnockout() {
  const current = await loadCurrentKnockout();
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
  return {
    tournament,
    semifinals: current.matches.filter((match) => match.stage === "semifinals").map((match, index) => toRow(match, `SF${index + 1}`, `Semifinal ${index + 1}`)),
    final: final ? toRow(final, "Final", "Final") : null,
    finalStatus: getFinalStatus(current.matches),
    bracket: buildBracket(current.matches),
    courts: await loadCourtAvailability(tournament.id)
  };
}

/** Public data: the bracket of the current tournament. Never add internal IDs here. */
export async function loadPublicBracket() {
  const current = await loadCurrentKnockout();
  return current && { tournamentName: current.tournament.name, ...buildBracket(current.matches) };
}
