import type { SetScore } from "@/src/tournament/group-scoring";
import { needsDecidingSet } from "@/src/tournament/knockout-scoring";

const between = (low: number, high: number) => low + Math.floor(Math.random() * (high - low + 1));
const toSet = (winner: number, loser: number): SetScore => Math.random() < 0.5
  ? { homePoints: winner, awayPoints: loser }
  : { homePoints: loser, awayPoints: winner };

function knockoutSet() {
  const loser = between(10, 22);
  return toSet(loser <= 19 ? 21 : loser === 20 ? 22 : 23, loser);
}

/** A valid random score for the development helpers. */
export function getRandomScore(knockout: boolean): SetScore[] {
  if (!knockout) return [toSet(21, between(10, 20)), toSet(21, between(10, 20))];
  const sets = [knockoutSet(), knockoutSet()];
  return needsDecidingSet(sets) ? [...sets, toSet(11, between(4, 10))] : sets;
}
