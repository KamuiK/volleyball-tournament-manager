import "server-only";
import { asc, eq } from "drizzle-orm";
import type { Database } from "@/src/db";
import { groups, teamGroups, teams } from "@/src/db/schema";
import { generateRoundRobinRounds, interleaveGroupRounds } from "@/src/tournament/pairings";
import type { Transaction } from "@/src/tournament/setup";

/**
 * The group matches that the assigned teams lead to. Start group stage saves exactly these, and the public pages show
 * them before that, so both must use this function (D-36).
 */
export async function loadGroupPlan(executor: Database | Transaction, tournamentId: string) {
  const groupTeams = await executor.select({ id: teams.id, name: teams.name, groupLabel: groups.label }).from(teams)
    .innerJoin(teamGroups, eq(teamGroups.teamId, teams.id))
    .innerJoin(groups, eq(groups.id, teamGroups.groupId))
    .where(eq(teams.tournamentId, tournamentId))
    .orderBy(asc(teams.createdAt), asc(teams.id));
  return interleaveGroupRounds(
    generateRoundRobinRounds(groupTeams.filter((team) => team.groupLabel === "Group A")),
    generateRoundRobinRounds(groupTeams.filter((team) => team.groupLabel === "Group B"))
  );
}
