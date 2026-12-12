import { describe, expect, it } from "vitest";
import { generateRoundRobinRounds, interleaveGroupRounds } from "@/src/tournament/pairings";

function makeTeams(prefix: string, count: number) {
  return Array.from({ length: count }, (_, index) => `${prefix}${index + 1}`);
}

function assertRoundRobin(teams: string[]) {
  const rounds = generateRoundRobinRounds(teams);
  expect(rounds).toHaveLength(5);
  const pairs = rounds.flatMap((round) => round.matches.map(({ home, away }) => [home, away].sort().join("/")));
  const expectedPairs = teams.flatMap((team, index) => teams.slice(index + 1).map((opponent) => [team, opponent].sort().join("/")));
  expect(new Set(pairs)).toEqual(new Set(expectedPairs));
  for (const team of teams) {
    expect(pairs.filter((pair) => pair.includes(team)).length).toBe(teams.length - 1);
  }
  for (const round of rounds) {
    const participants = round.matches.flatMap(({ home, away }) => [home, away]);
    expect(new Set(participants).size).toBe(participants.length);
  }
  return rounds;
}

function groupOrder(aCount: number, bCount: number) {
  return interleaveGroupRounds(
    generateRoundRobinRounds(makeTeams("A", aCount)),
    generateRoundRobinRounds(makeTeams("B", bCount))
  ).map((round) => round.matches.map((match) => match.group === "Group A" ? "A" : "B"));
}

describe("round-robin pairings", () => {
  it("pairs every team exactly once in each five-team group and assigns one bye per team", () => {
    const rounds = assertRoundRobin(makeTeams("T", 5));
    const byes = rounds.map((round) => round.bye);
    expect(byes).toHaveLength(5);
    expect(new Set(byes).size).toBe(5);
  });

  it("pairs every team exactly once in each six-team group without byes", () => {
    const rounds = assertRoundRobin(makeTeams("T", 6));
    expect(rounds.every((round) => round.matches.length === 3 && round.bye === undefined)).toBe(true);
  });

  it("is deterministic for the same setup-list order", () => {
    const teams = makeTeams("T", 6);
    expect(generateRoundRobinRounds(teams)).toEqual(generateRoundRobinRounds([...teams]));
    expect(generateRoundRobinRounds(teams)).not.toEqual(generateRoundRobinRounds([...teams].reverse()));
  });

  it("uses generator position to keep the setup-list order stable", () => {
    expect(generateRoundRobinRounds(makeTeams("A", 5))[0]).toEqual({
      roundNumber: 1,
      matches: [{ home: "A2", away: "A5" }, { home: "A3", away: "A4" }],
      bye: "A1"
    });
    expect(generateRoundRobinRounds(makeTeams("B", 6))[0]).toEqual({
      roundNumber: 1,
      matches: [{ home: "B1", away: "B6" }, { home: "B2", away: "B5" }, { home: "B3", away: "B4" }]
    });
  });

  it("interleaves same-numbered rounds by match index, Group A first", () => {
    expect(groupOrder(5, 5)).toEqual(Array.from({ length: 5 }, () => ["A", "B", "A", "B"]));
    expect(groupOrder(5, 6)).toEqual(Array.from({ length: 5 }, () => ["A", "B", "A", "B", "B"]));
    expect(groupOrder(6, 5)).toEqual(Array.from({ length: 5 }, () => ["A", "B", "A", "B", "A"]));
    expect(groupOrder(6, 6)).toEqual(Array.from({ length: 5 }, () => ["A", "B", "A", "B", "A", "B"]));
  });

  it("preserves round boundaries while interleaving", () => {
    const rounds = interleaveGroupRounds(
      generateRoundRobinRounds(makeTeams("A", 5)),
      generateRoundRobinRounds(makeTeams("B", 6))
    );
    expect(rounds.map((round) => round.roundNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(rounds.every((round) => round.matches.every((match) => match.roundNumber === round.roundNumber))).toBe(true);
    expect(rounds.every((round) => round.byes.length === 1 && round.byes[0]?.group === "Group A")).toBe(true);
  });
});
