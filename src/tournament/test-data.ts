import "server-only";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { courts, groups, matches, teamGroups, teams } from "@/src/db/schema";
import { storeMatchResult } from "@/src/tournament/match-results";
import { withLockedTournament, type ActionResult } from "@/src/tournament/setup";
import { openMatchStages } from "@/src/tournament/stage-labels";
import { getRandomScore } from "@/src/tournament/test-scores";

const teamNames = ["Alpine Smashers", "Beach Bandits", "Court Jesters", "Diggers United", "Ace Ventura", "Falcons", "Gravity Defiers", "Highline", "Iron Net", "Jump Servers", "Kill Shots", "Libero Lounge"];
const courtNames = ["Center Court", "Court 2", "Court 3"];
const unused = (names: string[], taken: { name: string }[]) => {
  const used = new Set(taken.map(({ name }) => name.toLocaleLowerCase()));
  return names.filter((name) => !used.has(name.toLocaleLowerCase()));
};

/** Development helper: adds what is missing for a tournament of this size. Existing teams, groups, and courts stay. */
export async function fillSetup(teamCount: 10 | 11 | 12): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    const existing = await tx.select({ name: teams.name }).from(teams).where(eq(teams.tournamentId, tournament.id));
    const newTeams = unused(teamNames, existing).slice(0, Math.max(0, teamCount - existing.length));
    // Distinct times keep the setup list in this order.
    const now = Date.now();
    if (newTeams.length > 0) await tx.insert(teams).values(newTeams.map((name, index) => ({ tournamentId: tournament.id, name, createdAt: new Date(now + index) })));

    const groupRows = await tx.select({ id: groups.id }).from(groups).where(eq(groups.tournamentId, tournament.id)).orderBy(asc(groups.label));
    if (groupRows.length !== 2) return { ok: false, message: "Group A or Group B is missing. Complete the tournament setup first." };
    const members = await tx.select({ id: teams.id, groupId: teamGroups.groupId }).from(teams)
      .leftJoin(teamGroups, eq(teamGroups.teamId, teams.id)).where(eq(teams.tournamentId, tournament.id)).orderBy(asc(teams.createdAt), asc(teams.id));
    const sizes = groupRows.map(({ id }) => members.filter((team) => team.groupId === id).length) as [number, number];
    const assignments = members.filter((team) => team.groupId === null).map((team) => {
      const target = sizes[0] <= sizes[1] ? 0 : 1;
      sizes[target] += 1;
      return { teamId: team.id, groupId: groupRows[target]!.id };
    });
    if (assignments.length > 0) await tx.insert(teamGroups).values(assignments);

    const existingCourts = await tx.select({ name: courts.name }).from(courts).where(eq(courts.tournamentId, tournament.id));
    const newCourts = unused(courtNames, existingCourts).slice(0, Math.max(0, courtNames.length - existingCourts.length));
    if (newCourts.length > 0) await tx.insert(courts).values(newCourts.map((name) => ({ tournamentId: tournament.id, name })));
    return { ok: true };
  }, true);
}

/** Development helper: saves a random valid result for every open match of the current stage. Saved results stay. */
export async function fillOpenResults(): Promise<ActionResult> {
  return withLockedTournament(async (tx, tournament) => {
    const stages = openMatchStages[tournament.currentStage];
    const open = stages.length === 0 ? [] : await tx.select({ id: matches.id, stage: matches.stage }).from(matches)
      .where(and(eq(matches.tournamentId, tournament.id), inArray(matches.stage, stages), eq(matches.resultType, "unplayed"), isNotNull(matches.homeTeamId), isNotNull(matches.awayTeamId)))
      .orderBy(asc(matches.sequence));
    if (open.length === 0) return { ok: false, message: "The current stage has no match without a result." };
    for (const { id, stage } of open) {
      const error = await storeMatchResult(tx, { tournamentId: tournament.id, matchId: id, stages, score: getRandomScore(stage !== "groups"), replaceExisting: false });
      // Throwing rolls back the results saved so far.
      if (error) throw new Error(error);
    }
    return { ok: true };
  });
}
