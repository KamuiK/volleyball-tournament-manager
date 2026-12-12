export type RoundRobinMatch<T> = { home: T; away: T };
export type RoundRobinRound<T> = {
  roundNumber: number;
  matches: RoundRobinMatch<T>[];
  bye?: T;
};

/** Generate a single round robin in stable circle-method order. */
export function generateRoundRobinRounds<T>(teams: readonly T[]): RoundRobinRound<T>[] {
  const rotating: (T | null)[] = [...teams];
  if (rotating.length % 2 === 1) rotating.push(null);
  const rounds: RoundRobinRound<T>[] = [];
  const roundCount = rotating.length - 1;

  for (let roundIndex = 0; roundIndex < roundCount; roundIndex += 1) {
    const matches: RoundRobinMatch<T>[] = [];
    let bye: T | undefined;
    for (let pairIndex = 0; pairIndex < rotating.length / 2; pairIndex += 1) {
      const first = rotating[pairIndex];
      const second = rotating[rotating.length - 1 - pairIndex];
      if (first === null) bye = second ?? undefined;
      else if (second === null) bye = first;
      else if (first !== undefined && second !== undefined) matches.push({ home: first, away: second });
    }
    rounds.push({ roundNumber: roundIndex + 1, matches, ...(bye === undefined ? {} : { bye }) });
    const fixed = rotating[0];
    const movable = rotating.slice(1);
    movable.unshift(movable.pop() ?? null);
    rotating.splice(0, rotating.length, fixed ?? null, ...movable);
  }
  return rounds;
}

export type InterleavedMatch<T> = RoundRobinMatch<T> & {
  roundNumber: number;
  group: "Group A" | "Group B";
};

export type InterleavedRound<T> = {
  roundNumber: number;
  matches: InterleavedMatch<T>[];
  byes: { group: "Group A" | "Group B"; team: T }[];
};

/** Merge same-numbered rounds, alternating A then B by match index. */
export function interleaveGroupRounds<T>(
  groupA: readonly RoundRobinRound<T>[],
  groupB: readonly RoundRobinRound<T>[]
): InterleavedRound<T>[] {
  const roundCount = Math.max(groupA.length, groupB.length);
  return Array.from({ length: roundCount }, (_, index) => {
    const a = groupA[index];
    const b = groupB[index];
    const matches: InterleavedMatch<T>[] = [];
    const matchCount = Math.max(a?.matches.length ?? 0, b?.matches.length ?? 0);
    for (let matchIndex = 0; matchIndex < matchCount; matchIndex += 1) {
      const aMatch = a?.matches[matchIndex];
      const bMatch = b?.matches[matchIndex];
      if (aMatch) matches.push({ ...aMatch, group: "Group A", roundNumber: index + 1 });
      if (bMatch) matches.push({ ...bMatch, group: "Group B", roundNumber: index + 1 });
    }
    const byes: InterleavedRound<T>["byes"] = [];
    if (a?.bye !== undefined) byes.push({ group: "Group A", team: a.bye });
    if (b?.bye !== undefined) byes.push({ group: "Group B", team: b.bye });
    return { roundNumber: index + 1, matches, byes };
  });
}
