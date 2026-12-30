import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/src/db";
import { courtAssignments, courts, groups, matches, matchSets, teamGroups, teams, tournaments } from "@/src/db/schema";
import { calculateGroupStandings } from "@/src/tournament/standings";

export async function loadGroupMatches() {
  const homeTeams = alias(teams, "home_team");
  const awayTeams = alias(teams, "away_team");
  const courtAssignmentCourts = alias(courts, "match_assignment_court");
  const courtHomeTeams = alias(teams, "court_match_home_team");
  const courtAwayTeams = alias(teams, "court_match_away_team");
  const firstSets = alias(matchSets, "first_set");
  const secondSets = alias(matchSets, "second_set");
  const [tournament] = await db.select().from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
  if (!tournament) return null;

  const [groupRows, teamRows, matchRows, courtRows] = await Promise.all([
    db.select({ id: groups.id, label: groups.label }).from(groups).where(eq(groups.tournamentId, tournament.id)).orderBy(asc(groups.label)),
    db.select({ id: teams.id, name: teams.name, groupId: teamGroups.groupId, groupLabel: groups.label })
      .from(teams).innerJoin(teamGroups, eq(teamGroups.teamId, teams.id))
      .innerJoin(groups, eq(groups.id, teamGroups.groupId))
      .where(eq(teams.tournamentId, tournament.id))
      .orderBy(asc(teams.createdAt), asc(teams.id)),
    db.select({
      id: matches.id,
      sequence: matches.sequence,
      roundNumber: matches.roundNumber,
      groupId: matches.groupId,
      groupLabel: groups.label,
      homeTeamId: matches.homeTeamId,
      homeTeamName: homeTeams.name,
      awayTeamId: matches.awayTeamId,
      awayTeamName: awayTeams.name,
      resultType: matches.resultType,
      firstSet: { homePoints: firstSets.homePoints, awayPoints: firstSets.awayPoints },
      secondSet: { homePoints: secondSets.homePoints, awayPoints: secondSets.awayPoints },
      assignedCourtId: courtAssignmentCourts.id,
      assignedCourtName: courtAssignmentCourts.name,
      assignmentActive: sql<boolean>`${courtAssignments.id} is not null and ${courtAssignments.releasedAt} is null`.as("assignment_active")
    }).from(matches)
      .innerJoin(groups, eq(groups.id, matches.groupId))
      .leftJoin(homeTeams, eq(homeTeams.id, matches.homeTeamId))
      .leftJoin(awayTeams, eq(awayTeams.id, matches.awayTeamId))
      .leftJoin(firstSets, and(eq(firstSets.matchId, matches.id), eq(firstSets.setNumber, 1)))
      .leftJoin(secondSets, and(eq(secondSets.matchId, matches.id), eq(secondSets.setNumber, 2)))
      .leftJoin(courtAssignments, eq(courtAssignments.matchId, matches.id))
      .leftJoin(courtAssignmentCourts, eq(courtAssignmentCourts.id, courtAssignments.courtId))
      .where(and(eq(matches.tournamentId, tournament.id), eq(matches.stage, "groups")))
      .orderBy(asc(matches.roundNumber), asc(matches.sequence)),
    db.select({
      id: courts.id,
      name: courts.name,
      occupied: sql<boolean>`${courtAssignments.id} is not null`.as("occupied"),
      matchId: matches.id,
      homeTeamName: courtHomeTeams.name,
      awayTeamName: courtAwayTeams.name,
      groupLabel: groups.label,
      roundNumber: matches.roundNumber
    }).from(courts)
      .leftJoin(courtAssignments, and(eq(courtAssignments.courtId, courts.id), isNull(courtAssignments.releasedAt)))
      .leftJoin(matches, eq(matches.id, courtAssignments.matchId))
      .leftJoin(courtHomeTeams, eq(courtHomeTeams.id, matches.homeTeamId))
      .leftJoin(courtAwayTeams, eq(courtAwayTeams.id, matches.awayTeamId))
      .leftJoin(groups, eq(groups.id, matches.groupId))
      .where(eq(courts.tournamentId, tournament.id))
      .orderBy(asc(courts.createdAt), asc(courts.id))
  ]);

  const savedSets = (match: (typeof matchRows)[number]) =>
    match.resultType !== "unplayed" && match.firstSet && match.secondSet ? [match.firstSet, match.secondSet] : null;
  const standings = groupRows.map((group) => {
    const groupMatches = matchRows.filter((match) => match.groupId === group.id)
      .map((match) => ({ homeTeamId: match.homeTeamId, awayTeamId: match.awayTeamId, sets: savedSets(match) }));
    return {
      group: group.label,
      provisional: groupMatches.some((match) => match.sets === null),
      rows: calculateGroupStandings(teamRows.filter((team) => team.groupId === group.id), groupMatches)
    };
  });

  const roundsByNumber = new Map<number, typeof matchRows>();
  for (const match of matchRows) {
    if (match.roundNumber === null) continue;
    const roundMatches = roundsByNumber.get(match.roundNumber) ?? [];
    roundMatches.push(match);
    roundsByNumber.set(match.roundNumber, roundMatches);
  }

  const rounds = [...roundsByNumber.entries()].sort(([a], [b]) => a - b).map(([roundNumber, roundMatchRows]) => {
    const byes = groupRows.flatMap((group) => {
      const groupTeams = teamRows.filter((team) => team.groupId === group.id);
      if (groupTeams.length !== 5) return [];
      const playingTeamIds = new Set(roundMatchRows
        .filter((match) => match.groupId === group.id)
        .flatMap((match) => [match.homeTeamId, match.awayTeamId])
        .filter((id): id is string => id !== null));
      return groupTeams.filter((team) => !playingTeamIds.has(team.id)).map((team) => ({
        group: group.label,
        teamName: team.name
      }));
    });
    return {
      roundNumber,
      matches: roundMatchRows.map((match) => ({
        id: match.id,
        sequence: match.sequence,
        group: match.groupLabel,
        homeTeamName: match.homeTeamName ?? "Unknown team",
        awayTeamName: match.awayTeamName ?? "Unknown team",
        resultType: match.resultType,
        sets: savedSets(match),
        assignment: match.assignedCourtId ? {
          courtId: match.assignedCourtId,
          courtName: match.assignedCourtName ?? "Unknown court",
          active: match.assignmentActive
        } : null
      })),
      byes
    };
  });

  return {
    tournament,
    rounds,
    standings,
    courts: courtRows.map((court) => ({
      id: court.id,
      name: court.name,
      occupied: court.occupied,
      assignedMatch: court.matchId ? {
        id: court.matchId,
        homeTeamName: court.homeTeamName ?? "Unknown team",
        awayTeamName: court.awayTeamName ?? "Unknown team",
        group: court.groupLabel ?? "Unknown group",
        roundNumber: court.roundNumber
      } : null
    }))
  };
}
