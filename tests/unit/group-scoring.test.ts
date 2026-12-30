import { describe, expect, it } from "vitest";
import { countSetsWon, formatScore, getGroupSetError, validateGroupScore } from "@/src/tournament/group-scoring";

describe("group set scores", () => {
  it.each([[21, 0], [0, 21], [21, 19], [21, 20], [20, 21]])("accepts %i–%i", (home, away) => {
    expect(getGroupSetError(home, away)).toBeNull();
  });
  it.each([[21, 21], [20, 20], [20, 18], [0, 0]])("rejects %i–%i because nobody or both reached 21", (home, away) => {
    expect(getGroupSetError(home, away)).toContain("exactly 21");
  });
  it.each([[22, 20], [23, 21], [-1, 21], [21, 1.5], [Number.NaN, 21], ["21", 10], [null, 21], [undefined, undefined], [Infinity, 21]])("rejects %s–%s as an impossible number", (home, away) => {
    expect(getGroupSetError(home, away)).toContain("whole numbers from 0 to 21");
  });
});

describe("group match scores", () => {
  const set = (homePoints: unknown, awayPoints: unknown) => ({ homePoints, awayPoints });
  it("requires exactly two sets, so a deciding set is rejected", () => {
    for (const value of [undefined, null, "x", {}, [], [set(21, 10)], [set(21, 10), set(10, 21), set(11, 5)]]) {
      expect(validateGroupScore(value)).toMatchObject({ ok: false, message: "Enter the scores of exactly two sets." });
    }
  });
  it("names the invalid set", () => {
    expect(validateGroupScore([set(21, 10), set(20, 18)])).toMatchObject({ ok: false, message: expect.stringContaining("Set 2:") });
    expect(validateGroupScore([null, set(21, 18)])).toMatchObject({ ok: false, message: expect.stringContaining("Set 1:") });
  });
  it("returns only the known fields", () => {
    expect(validateGroupScore([{ ...set(21, 10), extra: 1 }, set(20, 21)])).toEqual({ ok: true, score: [set(21, 10), set(20, 21)] });
  });
  it("derives 2–0, 1–1, and 0–2", () => {
    const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
    expect(countSetsWon(score([21, 1], [21, 20]))).toEqual({ home: 2, away: 0 });
    expect(countSetsWon(score([1, 21], [20, 21]))).toEqual({ home: 0, away: 2 });
    expect(formatScore(score([21, 15], [20, 21]))).toBe("1–1 (21–15, 20–21)");
  });
});
