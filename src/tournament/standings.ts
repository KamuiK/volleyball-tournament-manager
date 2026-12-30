import { countSetsWon, type SetScore } from "@/src/tournament/group-scoring";

export type StandingsTeam = { id: string; name: string };
/** `sets` is null until a result is saved. */
export type StandingsMatch = { homeTeamId: string | null; awayTeamId: string | null; sets: SetScore[] | null };
/** A drawn final rank. It counts only while the drawn teams are exactly the ones tied for those ranks. */
export type LotOutcome = { rank: number; teamId: string };
export type StandingsRow = {
  teamId: string;
  teamName: string;
  rank: number;
  /** Shares its rank because every criterion before drawing lots is equal. */
  tied: boolean;
  /** Its rank was decided by drawing lots. */
  byLot: boolean;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  difference: number;
  tablePoints: number;
};

type Totals = Omit<StandingsRow, "rank" | "tied" | "byLot">;

function compareTotals(a: Totals, b: Totals) {
  return b.tablePoints - a.tablePoints || b.difference - a.difference || b.pointsFor - a.pointsFor;
}

function headToHeadWinner(a: Totals, b: Totals, matches: StandingsMatch[]): string | null {
  const direct = matches.find((match) => match.sets !== null
    && [match.homeTeamId, match.awayTeamId].includes(a.teamId)
    && [match.homeTeamId, match.awayTeamId].includes(b.teamId));
  if (!direct?.sets) return null;
  const won = countSetsWon(direct.sets);
  if (won.home === won.away) return null;
  return won.home > won.away ? direct.homeTeamId : direct.awayTeamId;
}

/**
 * Ranks one group (FR-04): table points, point difference, points scored, then head-to-head
 * when exactly two teams remain tied, then a recorded lot outcome. Teams still tied share a rank.
 */
export function calculateGroupStandings(teams: StandingsTeam[], matches: StandingsMatch[], lots: LotOutcome[] = []): StandingsRow[] {
  const totals = new Map<string, Totals>(teams.map((team) => [team.id, {
    teamId: team.id, teamName: team.name, played: 0, wins: 0, draws: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, difference: 0, tablePoints: 0
  }]));

  function add(teamId: string | null, setsWon: number, setsLost: number, pointsFor: number, pointsAgainst: number) {
    const row = teamId ? totals.get(teamId) : undefined;
    if (!row) return;
    row.played += 1;
    if (setsWon > setsLost) row.wins += 1;
    else if (setsWon === setsLost) row.draws += 1;
    else row.losses += 1;
    row.pointsFor += pointsFor;
    row.pointsAgainst += pointsAgainst;
    row.difference = row.pointsFor - row.pointsAgainst;
    row.tablePoints = 2 * row.wins + row.draws;
  }

  for (const match of matches) {
    if (!match.sets) continue;
    const won = countSetsWon(match.sets);
    const homePoints = match.sets.reduce((sum, set) => sum + set.homePoints, 0);
    const awayPoints = match.sets.reduce((sum, set) => sum + set.awayPoints, 0);
    add(match.homeTeamId, won.home, won.away, homePoints, awayPoints);
    add(match.awayTeamId, won.away, won.home, awayPoints, homePoints);
  }

  const sorted = [...totals.values()].sort(compareTotals);
  const rows: StandingsRow[] = [];
  while (rows.length < sorted.length) {
    const rank = rows.length + 1;
    const equal = sorted.filter((row) => compareTotals(row, sorted[rows.length]!) === 0);
    const [first, second] = equal;
    const winnerId = equal.length === 2 ? headToHeadWinner(first!, second!, matches) : null;
    if (winnerId) {
      const ordered = first!.teamId === winnerId ? [first!, second!] : [second!, first!];
      rows.push(...ordered.map((row, index) => ({ ...row, rank: rank + index, tied: false, byLot: false })));
      continue;
    }
    // Lots count only for ties that affect ranks 1 and 2 or the cut between 2 and 3.
    const drawn = equal.length > 1 && rank <= 2
      ? equal.map((_, index) => equal.find((row) => row.teamId === lots.find((lot) => lot.rank === rank + index)?.teamId))
      : [];
    const order = drawn.filter((row) => row !== undefined);
    if (order.length > 0 && new Set(order).size === equal.length && lots.length === equal.length) {
      rows.push(...order.map((row, index) => ({ ...row, rank: rank + index, tied: false, byLot: true })));
    } else {
      rows.push(...equal.map((row) => ({ ...row, rank, tied: equal.length > 1, byLot: false })));
    }
  }
  return rows;
}
