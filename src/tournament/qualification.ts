import type { StandingsRow } from "@/src/tournament/standings";

export type QualificationTeam = { teamId: string; teamName: string };
export type QualificationTie = { firstRank: number; teams: QualificationTeam[]; resolved: boolean };
export type QualificationGroup = { group: string; matchCount: number; openMatches: number; rows: StandingsRow[] };
export type SemifinalPairing = { name: string; home: QualificationTeam & { slot: string }; away: QualificationTeam & { slot: string } };

const toTeam = ({ teamId, teamName }: StandingsRow): QualificationTeam => ({ teamId, teamName });
const joinNames = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
export const formatTiedTeams = (tie: QualificationTie) => joinNames(tie.teams.map((team) => team.teamName));

/** Tells the organizer that a new result deleted lot outcomes, or nothing when it did not. */
export const getClearedLotNotice = (groups: string[]) => groups.length > 0
  ? { notice: `The recorded lot outcome for ${groups.join(" and ")} was deleted because this result changed the tie.` }
  : {};

/**
 * The tie that needs a lot outcome (FR-04): it affects ranks 1 and 2 or the cut between 2 and 3.
 * A tie has at least two teams, so a group can only have one that starts at rank 1 or 2.
 */
export function getQualificationTie(rows: StandingsRow[]): QualificationTie | null {
  const decided = rows.filter((row) => row.byLot);
  if (decided.length > 0) return { firstRank: decided[0]!.rank, teams: decided.map(toTeam), resolved: true };
  const first = rows.find((row) => row.tied && row.rank <= 2);
  if (!first) return null;
  return { firstRank: first.rank, teams: rows.filter((row) => row.rank === first.rank).map(toTeam), resolved: false };
}

/** Everything that still blocks the semifinals, and the pairings (A1–B2, B1–A2) once nothing does. */
export function getSemifinalStatus(groups: QualificationGroup[]): { blockers: string[]; pairings: SemifinalPairing[] | null } {
  const blockers = ["Group A", "Group B"].flatMap((label) => {
    const group = groups.find((item) => item.group === label);
    if (!group || group.matchCount === 0) return [`${label} has no matches.`];
    if (group.openMatches > 0) return [`${label}: ${group.openMatches} of ${group.matchCount} matches ${group.openMatches === 1 ? "has" : "have"} no result.`];
    if (group.rows.length < 2) return [`${label} has fewer than two teams.`];
    const tie = getQualificationTie(group.rows);
    return tie && !tie.resolved ? [`${label}: record the lot outcome for ${formatTiedTeams(tie)}.`] : [];
  });
  if (blockers.length > 0) return { blockers, pairings: null };

  const qualifier = (letter: "A" | "B", rank: 1 | 2) => ({
    ...toTeam(groups.find((item) => item.group === `Group ${letter}`)!.rows[rank - 1]!),
    slot: `${letter}${rank}`
  });
  return { blockers, pairings: [
    { name: "Semifinal 1", home: qualifier("A", 1), away: qualifier("B", 2) },
    { name: "Semifinal 2", home: qualifier("B", 1), away: qualifier("A", 2) }
  ] };
}
