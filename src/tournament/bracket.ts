import type { SetScore } from "@/src/tournament/group-scoring";

export type KnockoutResult = {
  stage: "semifinals" | "final" | "third_place";
  resultType: "unplayed" | "normal" | "forfeit";
  homeTeamId: string | null;
  homeTeamName: string | null;
  awayTeamId: string | null;
  awayTeamName: string | null;
  winnerTeamId: string | null;
  sets: SetScore[] | null;
};
export type Finalist = { teamId: string; teamName: string };
export type BracketSide = { slot: string; teamName: string | null };
/** Public data: never add internal IDs here. */
export type BracketMatch = { name: string; home: BracketSide; away: BracketSide; winner: "home" | "away" | null; sets: SetScore[] | null; forfeit: boolean };

const semifinalSlots = [["A1", "B2"], ["B1", "A2"]] as const;

type Side = Finalist & { side: "home" | "away" };

export function getWinner(match: KnockoutResult | undefined): Side | null {
  if (!match || match.resultType === "unplayed" || !match.sets || !match.winnerTeamId) return null;
  if (match.winnerTeamId === match.homeTeamId && match.homeTeamName) return { teamId: match.homeTeamId, teamName: match.homeTeamName, side: "home" };
  if (match.winnerTeamId === match.awayTeamId && match.awayTeamName) return { teamId: match.awayTeamId, teamName: match.awayTeamName, side: "away" };
  return null;
}

export function getLoser(match: KnockoutResult | undefined): Side | null {
  const winner = getWinner(match);
  if (!match || !winner) return null;
  if (winner.side === "home") return match.awayTeamId && match.awayTeamName ? { teamId: match.awayTeamId, teamName: match.awayTeamName, side: "away" } : null;
  return match.homeTeamId && match.homeTeamName ? { teamId: match.homeTeamId, teamName: match.homeTeamName, side: "home" } : null;
}

/** Everything that still blocks the final stage, and the finalists (winners of semifinals 1 and 2) once nothing does. Expects sequence order. */
export function getFinalStatus(matches: KnockoutResult[]): { blockers: string[]; finalists: [Finalist, Finalist] | null } {
  const semifinals = matches.filter((match) => match.stage === "semifinals");
  if (semifinals.length !== 2) return { blockers: ["The two semifinals have not been created."], finalists: null };
  const winners = semifinals.map(getWinner);
  const [first, second] = winners;
  if (first && second) return { blockers: [], finalists: [{ teamId: first.teamId, teamName: first.teamName }, { teamId: second.teamId, teamName: second.teamName }] };
  return { blockers: winners.flatMap((winner, index) => winner ? [] : [`Semifinal ${index + 1} has no result.`]), finalists: null };
}

/** The complete bracket; `thirdPlace` is null while that match is disabled. Slots without a known team keep `teamName: null`. Expects sequence order. */
export function buildBracket(matches: KnockoutResult[], thirdPlaceEnabled: boolean): { semifinals: BracketMatch[]; final: BracketMatch; thirdPlace: BracketMatch | null } {
  const semifinals = matches.filter((match) => match.stage === "semifinals");
  const final = matches.find((match) => match.stage === "final");
  const thirdPlace = matches.find((match) => match.stage === "third_place");
  const toMatch = (match: KnockoutResult | undefined, name: string, home: BracketSide, away: BracketSide): BracketMatch => ({
    name, home, away, winner: getWinner(match)?.side ?? null, sets: match?.sets ?? null, forfeit: match?.resultType === "forfeit"
  });
  return {
    semifinals: semifinalSlots.map(([home, away], index) => {
      const match = semifinals[index];
      return toMatch(match, `Semifinal ${index + 1}`, { slot: home, teamName: match?.homeTeamName ?? null }, { slot: away, teamName: match?.awayTeamName ?? null });
    }),
    // Before the final exists, a decided semifinal already shows its winner in the final.
    final: toMatch(final, "Final",
      { slot: "Winner of semifinal 1", teamName: final?.homeTeamName ?? getWinner(semifinals[0])?.teamName ?? null },
      { slot: "Winner of semifinal 2", teamName: final?.awayTeamName ?? getWinner(semifinals[1])?.teamName ?? null }),
    thirdPlace: thirdPlaceEnabled ? toMatch(thirdPlace, "Third-place match",
      { slot: "Loser of semifinal 1", teamName: thirdPlace?.homeTeamName ?? getLoser(semifinals[0])?.teamName ?? null },
      { slot: "Loser of semifinal 2", teamName: thirdPlace?.awayTeamName ?? getLoser(semifinals[1])?.teamName ?? null }) : null
  };
}
