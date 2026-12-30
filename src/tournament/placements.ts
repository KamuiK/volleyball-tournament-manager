import { getLoser, getWinner, type Finalist, type KnockoutResult } from "@/src/tournament/bracket";

export type Placement = { place: 1 | 2 | 3 | 4; joint: boolean; team: Finalist | null };
/** What the organizer confirmed when finalizing. */
export type ConfirmedPlacement = { place: number; teamId: string };

/** Points scored minus points conceded across every set of the match, including deciding and forfeit sets. */
function getLoserDifference(match: KnockoutResult): (Finalist & { difference: number }) | null {
  const loser = getLoser(match);
  if (!loser || !match.sets) return null;
  const homeDifference = match.sets.reduce((sum, set) => sum + set.homePoints - set.awayPoints, 0);
  return { teamId: loser.teamId, teamName: loser.teamName, difference: loser.side === "home" ? homeDifference : -homeDifference };
}

const toTeam = (team: Finalist | null | undefined): Finalist | null => team ? { teamId: team.teamId, teamName: team.teamName } : null;

/**
 * Placements 1 to 4 (FR-08) and everything that still blocks finalizing. Without a third-place match, the semifinal
 * losers' signed point differences decide; equal means joint third and no fourth. Expects sequence order.
 */
export function getPlacements(matches: KnockoutResult[], thirdPlaceEnabled: boolean): {
  rows: Placement[];
  /** The compared semifinal losers, best first. Null when a match decides or the semifinals are still open. */
  differences: { teamName: string; difference: number }[] | null;
  blockers: string[];
} {
  const final = matches.find((match) => match.stage === "final");
  const thirdPlace = matches.find((match) => match.stage === "third_place");
  const rows: Placement[] = [
    { place: 1, joint: false, team: toTeam(getWinner(final)) },
    { place: 2, joint: false, team: toTeam(getLoser(final)) }
  ];
  const blockers = !final ? ["The final stage has not started."] : getWinner(final) ? [] : ["The final has no result."];

  if (thirdPlaceEnabled) {
    if (final && !getWinner(thirdPlace)) blockers.push("The third-place match has no result.");
    rows.push({ place: 3, joint: false, team: toTeam(getWinner(thirdPlace)) }, { place: 4, joint: false, team: toTeam(getLoser(thirdPlace)) });
    return { rows, differences: null, blockers };
  }

  // Semifinal results can change until the final stage starts, so third place is decided only from then on.
  const losers = final
    ? matches.filter((match) => match.stage === "semifinals").map(getLoserDifference).filter((loser) => loser !== null)
    : [];
  const [first, second] = losers.sort((a, b) => b.difference - a.difference);
  if (!first || !second) {
    if (final) blockers.push("Third place cannot be decided, because a semifinal has no result.");
    rows.push({ place: 3, joint: false, team: null }, { place: 4, joint: false, team: null });
    return { rows, differences: null, blockers };
  }
  const joint = first.difference === second.difference;
  rows.push({ place: 3, joint, team: toTeam(first) }, { place: joint ? 3 : 4, joint, team: toTeam(second) });
  return { rows, differences: [first, second].map(({ teamName, difference }) => ({ teamName, difference })), blockers };
}

/** For example "3rd place" or "Joint 3rd place". */
export function formatPlace({ place, joint }: Pick<Placement, "place" | "joint">) {
  return `${joint ? "Joint " : ""}${{ 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" }[place]} place`;
}
