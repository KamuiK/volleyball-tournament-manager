export type SetScore = { homePoints: number; awayPoints: number };
export type GroupScore = [SetScore, SetScore];
export type GroupScoreErrors = [string | null, string | null];

const setPoints = 21;

/** A group set ends when one team reaches 21; 21–20 is valid. Returns a correction message, or null when valid. */
export function getGroupSetError(home: unknown, away: unknown): string | null {
  const points = [home, away];
  if (!points.every((value): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= setPoints)) {
    return `Enter whole numbers from 0 to ${setPoints} for both teams.`;
  }
  if (points.filter((value) => value === setPoints).length !== 1) {
    return `One team must have exactly ${setPoints} points and the other ${setPoints - 1} or fewer.`;
  }
  return null;
}

/** Validates untrusted input. A group match always has exactly two fully played sets. */
export function validateGroupScore(value: unknown): { ok: true; score: GroupScore } | { ok: false; message: string } {
  if (!Array.isArray(value) || value.length !== 2) return { ok: false, message: "Enter the scores of exactly two sets." };
  const score: SetScore[] = [];
  for (const [index, set] of value.entries()) {
    const { homePoints, awayPoints } = (set ?? {}) as Partial<Record<keyof SetScore, unknown>>;
    const error = getGroupSetError(homePoints, awayPoints);
    if (error) return { ok: false, message: `Set ${index + 1}: ${error}` };
    score.push({ homePoints: homePoints as number, awayPoints: awayPoints as number });
  }
  return { ok: true, score: score as GroupScore };
}

export function countSetsWon(sets: SetScore[]) {
  const home = sets.filter((set) => set.homePoints > set.awayPoints).length;
  return { home, away: sets.length - home };
}

/** For example "2–0 (21–15, 21–20)". */
export function formatScore(sets: SetScore[]) {
  const won = countSetsWon(sets);
  return `${won.home}–${won.away} (${sets.map((set) => `${set.homePoints}–${set.awayPoints}`).join(", ")})`;
}
