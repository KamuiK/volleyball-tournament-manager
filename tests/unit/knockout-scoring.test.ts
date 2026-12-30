import { describe, expect, it } from "vitest";
import { getKnockoutSetError, needsDecidingSet, validateKnockoutScore } from "@/src/tournament/knockout-scoring";

const score = (...sets: [unknown, unknown][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));

describe("knockout set rules", () => {
  it.each([[21, 0], [21, 19], [19, 21], [22, 20], [23, 21], [23, 22], [22, 23]])("accepts %s–%s in sets 1 and 2", (home, away) => {
    expect(getKnockoutSetError(1, home, away)).toBeNull();
    expect(getKnockoutSetError(2, home, away)).toBeNull();
  });
  it.each([[21, 20], [20, 20], [21, 21], [22, 21], [22, 19], [23, 20], [23, 23], [24, 22], [20, 18], [11, 9], [-1, 21], [21, 1.5], ["21", 3], [Number.NaN, 21], [null, 21]])("rejects %s–%s in sets 1 and 2", (home, away) => {
    expect(getKnockoutSetError(1, home, away)).not.toBeNull();
  });
  it.each([[11, 0], [11, 10], [10, 11]])("accepts %s–%s in the deciding set", (home, away) => {
    expect(getKnockoutSetError(3, home, away)).toBeNull();
  });
  it.each([[12, 10], [11, 11], [10, 9], [21, 15], [-1, 11]])("rejects %s–%s in the deciding set", (home, away) => {
    expect(getKnockoutSetError(3, home, away)).not.toBeNull();
  });
});

describe("knockout score", () => {
  it("accepts 2–0 and 2–1 for either team", () => {
    for (const valid of [score([21, 15], [23, 22]), score([15, 21], [20, 22]), score([21, 15], [15, 21], [11, 10]), score([15, 21], [21, 15], [3, 11])]) {
      expect(validateKnockoutScore(valid)).toEqual({ ok: true, score: valid });
    }
  });
  it.each([
    ["a draw", score([21, 15], [15, 21]), "deciding set is required"],
    ["a third set after 2–0", score([21, 15], [21, 15], [11, 5]), "no deciding set"],
    ["one set", score([21, 15]), "Enter two sets"],
    ["four sets", score([21, 15], [15, 21], [11, 5], [11, 5]), "Enter two sets"],
    ["an invalid deciding set", score([21, 15], [15, 21], [21, 15]), "Set 3"],
    ["a group-only ending", score([21, 20], [21, 15]), "Set 1"],
    ["missing values", [null, {}], "Set 1"],
    ["no list", "21-15", "Enter two sets"]
  ])("rejects %s", (_name, value, message) => {
    expect(validateKnockoutScore(value)).toMatchObject({ ok: false, message: expect.stringContaining(message) });
  });
  it("needs a deciding set only after two valid split sets", () => {
    expect(needsDecidingSet(score([21, 15], [15, 21]))).toBe(true);
    expect(needsDecidingSet(score([21, 15], [21, 15]))).toBe(false);
    expect(needsDecidingSet(score([21, 15], [20, 21]))).toBe(false);
    expect(needsDecidingSet(score([21, 15]))).toBe(false);
  });
});
