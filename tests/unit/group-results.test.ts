import { beforeEach, describe, expect, it, vi } from "vitest";

const { clearLots, release, withLock } = vi.hoisted(() => ({ clearLots: vi.fn(), release: vi.fn(), withLock: vi.fn() }));
vi.mock("@/src/tournament/group-matches", () => ({ loadGroupMatches: vi.fn() }));
vi.mock("@/src/tournament/court-assignments", () => ({ releaseMatchAssignment: release }));
vi.mock("@/src/tournament/semifinals", () => ({ clearObsoleteLotOutcomes: clearLots }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { saveForfeit } from "@/src/tournament/forfeits";
import { saveGroupResult } from "@/src/tournament/group-results";

const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
const unplayed = { resultType: "unplayed", homeTeamId: "home", awayTeamId: "away" };

/** Records writes; the real SQL is covered by group-results.database.test.ts. */
function useMatch(match: object | undefined) {
  const writes = { deleted: 0, sets: undefined as unknown, match: undefined as unknown };
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => match ? [match] : [] }) }) }),
    delete: () => ({ where: async () => { writes.deleted += 1; } }),
    insert: () => ({ values: async (values: unknown) => { writes.sets = values; } }),
    update: () => ({ set: (values: unknown) => ({ where: async () => { writes.match = values; } }) })
  };
  withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage: "groups" }));
  return { tx, writes };
}

describe("saving a group result", () => {
  beforeEach(() => { vi.resetAllMocks(); clearLots.mockResolvedValue([]); });

  it("stores both sets and the winner, and releases the court in the same locked group-stage transaction", async () => {
    const { tx, writes } = useMatch(unplayed);
    expect((await saveGroupResult("match", score([15, 21], [20, 21]), false)).ok).toBe(true);
    expect(writes.sets).toEqual([{ matchId: "match", setNumber: 1, homePoints: 15, awayPoints: 21 }, { matchId: "match", setNumber: 2, homePoints: 20, awayPoints: 21 }]);
    expect(writes.match).toMatchObject({ resultType: "normal", winnerTeamId: "away" });
    expect(release).toHaveBeenCalledExactlyOnceWith(tx, "match");
    expect(clearLots).toHaveBeenCalledExactlyOnceWith(tx, "tournament");
    expect(withLock).toHaveBeenCalledExactlyOnceWith(expect.any(Function), false, "groups", expect.stringContaining("only during the group stage"));
  });

  it("tells the organizer when a correction deleted a recorded lot outcome", async () => {
    useMatch({ ...unplayed, resultType: "normal" });
    expect(await saveGroupResult("match", score([21, 1], [21, 1]), true)).toEqual({ ok: true, message: "Result saved." });
    clearLots.mockResolvedValue(["Group A"]);
    expect(await saveGroupResult("match", score([21, 1], [21, 1]), true)).toMatchObject({ ok: true, notice: expect.stringContaining("lot outcome for Group A was deleted") });
  });

  it("stores a draw without a winner when correcting a result", async () => {
    const { writes } = useMatch({ ...unplayed, resultType: "normal" });
    expect((await saveGroupResult("match", score([21, 15], [20, 21]), true)).ok).toBe(true);
    expect(writes.deleted).toBe(1);
    expect(writes.match).toMatchObject({ winnerTeamId: null });
  });

  it("stores a forfeit as a forfeit won by the other team, and releases the court", async () => {
    const { tx, writes } = useMatch(unplayed);
    expect((await saveForfeit("match", "home", false)).ok).toBe(true);
    expect(writes.sets).toEqual([1, 2].map((setNumber) => ({ matchId: "match", setNumber, homePoints: 0, awayPoints: 21 })));
    expect(writes.match).toMatchObject({ resultType: "forfeit", winnerTeamId: "away" });
    expect(release).toHaveBeenCalledExactlyOnceWith(tx, "match");
  });

  it("replaces a forfeit recorded by mistake with set scores", async () => {
    const { writes } = useMatch({ ...unplayed, resultType: "forfeit" });
    expect((await saveGroupResult("match", score([21, 15], [21, 20]), true)).ok).toBe(true);
    expect(writes.match).toMatchObject({ resultType: "normal", winnerTeamId: "home" });
  });

  it.each([
    ["an unintended overwrite", { ...unplayed, resultType: "normal" }, false, "already has a saved result"],
    ["an unintended overwrite of a forfeit", { ...unplayed, resultType: "forfeit" }, false, "already has a saved result"],
    ["a missing team", { ...unplayed, awayTeamId: null }, false, "both teams"],
    ["an unknown match", undefined, false, "could not be found"]
  ])("rejects %s without writing", async (_name, match, replace, message) => {
    const { writes } = useMatch(match);
    expect(await saveGroupResult("match", score([21, 1], [21, 1]), replace)).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(writes).toEqual({ deleted: 0, sets: undefined, match: undefined });
    expect(release).not.toHaveBeenCalled();
  });

  it("rejects an invalid score before opening a transaction", async () => {
    expect(await saveGroupResult("match", score([22, 20], [21, 1]), false)).toMatchObject({ ok: false });
    expect(withLock).not.toHaveBeenCalled();
  });
});
