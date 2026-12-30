import { countSetsWon, type SetScore } from "@/src/tournament/group-scoring";

export type KnockoutScoreErrors = (string | null)[];

const isPoints = (value: unknown, highest: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= highest;

/** Sets 1 and 2 go to 21 with a two-point lead and a cap at 23 (23–22 is valid). The deciding set 3 goes to 11 without a lead. */
export function getKnockoutSetError(setNumber: number, home: unknown, away: unknown): string | null {
  const highest = setNumber === 3 ? 11 : 23;
  if (!isPoints(home, highest) || !isPoints(away, highest)) return `Enter whole numbers from 0 to ${highest} for both teams.`;
  const winner = Math.max(home, away);
  const loser = Math.min(home, away);
  if (setNumber === 3) return winner === 11 && loser < 11 ? null : "One team must have exactly 11 points and the other 10 or fewer.";
  const valid = (winner === 21 && loser <= 19) || (winner === 22 && loser === 20) || (winner === 23 && (loser === 21 || loser === 22));
  return valid ? null : "A set ends at 21 with a two-point lead, or at 22–20, 23–21, or 23–22.";
}

/** True once sets 1 and 2 are valid and each team won one of them. */
export function needsDecidingSet(sets: { homePoints: unknown; awayPoints: unknown }[]): boolean {
  const firstTwo = sets.slice(0, 2);
  return firstTwo.length === 2
    && firstTwo.every((set, index) => getKnockoutSetError(index + 1, set.homePoints, set.awayPoints) === null)
    && countSetsWon(firstTwo as SetScore[]).home === 1;
}

/** Validates untrusted input: two sets when one team won both, otherwise exactly three. A valid score always has a winner. */
export function validateKnockoutScore(value: unknown): { ok: true; score: SetScore[] } | { ok: false; message: string } {
  if (!Array.isArray(value) || value.length < 2 || value.length > 3) return { ok: false, message: "Enter two sets, and a deciding set at one set each." };
  const score: SetScore[] = [];
  for (const [index, set] of value.entries()) {
    const { homePoints, awayPoints } = (set ?? {}) as Partial<Record<keyof SetScore, unknown>>;
    const error = getKnockoutSetError(index + 1, homePoints, awayPoints);
    if (error) return { ok: false, message: `Set ${index + 1}: ${error}` };
    score.push({ homePoints: homePoints as number, awayPoints: awayPoints as number });
  }
  const deciding = needsDecidingSet(score);
  if (deciding && score.length === 2) return { ok: false, message: "Each team won one set, so a deciding set is required." };
  if (!deciding && score.length === 3) return { ok: false, message: "One team won both sets, so there is no deciding set." };
  return { ok: true, score };
}
