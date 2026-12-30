import { beforeEach, describe, expect, it, vi } from "vitest";

const { store, withLock } = vi.hoisted(() => ({ store: vi.fn(), withLock: vi.fn() }));
vi.mock("@/src/db", () => ({ db: {} }));
vi.mock("@/src/tournament/match-results", () => ({ storeMatchResult: store }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { matches, tournaments } from "@/src/db/schema";
import { saveKnockoutResult, startFinalStage } from "@/src/tournament/knockout";
import { openMatchStages } from "@/src/tournament/stage-labels";

const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
const valid = score([21, 15], [15, 21], [11, 9]);

beforeEach(() => { vi.resetAllMocks(); });

describe("open match stages", () => {
  it("opens exactly the matches of the current stage", () => {
    expect(openMatchStages).toEqual({ setup: [], groups: ["groups"], quarterfinals: [], semifinals: ["semifinals"], final_stage: ["final"], finalized: [] });
  });
});

describe("saving a knockout result", () => {
  const useStage = (currentStage: string) => {
    const tx = {};
    withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage }));
    store.mockResolvedValue(null);
    return tx;
  };

  it.each([["semifinals", "semifinals"], ["final_stage", "final"]])("in stage %s stores only %s results, under the lock", async (currentStage, stage) => {
    const tx = useStage(currentStage);
    expect((await saveKnockoutResult("match", valid, true)).ok).toBe(true);
    expect(store).toHaveBeenCalledExactlyOnceWith(tx, { tournamentId: "tournament", matchId: "match", stages: [stage], score: valid, replaceExisting: true });
  });

  it.each(["setup", "groups", "finalized"])("rejects every write in stage %s", async (currentStage) => {
    useStage(currentStage);
    expect(await saveKnockoutResult("match", valid, true)).toMatchObject({ ok: false, message: expect.stringContaining("only while their stage is open") });
    expect(store).not.toHaveBeenCalled();
  });

  it("rejects an invalid score before opening a transaction and passes on a rejected write", async () => {
    useStage("semifinals");
    expect(await saveKnockoutResult("match", score([21, 15], [15, 21]), false)).toMatchObject({ ok: false });
    expect(withLock).not.toHaveBeenCalled();
    store.mockResolvedValue("Already saved.");
    expect(await saveKnockoutResult("match", valid, false)).toEqual({ ok: false, message: "Already saved." });
  });
});

describe("starting the final stage", () => {
  type Row = Record<string, unknown>;
  const row = (id: string, home: string, away: string, winner: string | null, stage = "semifinals"): Row[] => {
    const base = { id, stage, resultType: winner ? "normal" : "unplayed", homeTeamId: home, homeTeamName: `Team ${home}`, awayTeamId: away, awayTeamName: `Team ${away}`, winnerTeamId: winner, courtId: null, courtName: null, assignmentActive: false };
    return winner ? [{ ...base, homePoints: 21, awayPoints: 10 }, { ...base, homePoints: 21, awayPoints: 11 }] : [{ ...base, homePoints: null, awayPoints: null }];
  };
  /** Records writes; the real SQL is covered by knockout.database.test.ts. */
  function useTransaction(rows: Row[]) {
    const writes: [string, unknown, unknown][] = [];
    const query = { leftJoin: () => query, where: () => Object.assign(Promise.resolve([{ sequence: 22 }]), { orderBy: async () => rows }) };
    const tx = {
      select: () => ({ from: () => query }),
      insert: (target: unknown) => ({ values: async (values: unknown) => { writes.push(["insert", target, values]); } }),
      update: (target: unknown) => ({ set: (values: unknown) => ({ where: async () => { writes.push(["update", target, values]); } }) })
    };
    withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage: "semifinals" }));
    return writes;
  }
  const complete = [...row("sf1", "A", "W", "W"), ...row("sf2", "V", "B", "V")];

  it("locks the semifinals and creates the final between both winners", async () => {
    const writes = useTransaction(complete);
    expect((await startFinalStage(["W", "V"])).ok).toBe(true);
    expect(writes).toEqual([
      ["update", tournaments, expect.objectContaining({ currentStage: "final_stage" })],
      ["insert", matches, { tournamentId: "tournament", stage: "final", sequence: 23, homeTeamId: "W", awayTeamId: "V" }]
    ]);
    expect(withLock).toHaveBeenCalledExactlyOnceWith(expect.any(Function), false, "semifinals", expect.stringContaining("only from the semifinals"));
  });

  it.each([
    ["a semifinal without a result", [...row("sf1", "A", "W", "W"), ...row("sf2", "V", "B", null)], ["W", "V"], "Semifinal 2 has no result"],
    ["finalists other than the confirmed ones", complete, ["A", "V"], "finalists changed"],
    ["the finalists in another order", complete, ["V", "W"], "finalists changed"],
    ["an existing final", [...complete, ...row("final", "W", "V", null, "final")], ["W", "V"], "already exists"]
  ])("rejects %s without writing", async (_name, rows, confirmed, message) => {
    const writes = useTransaction(rows);
    expect(await startFinalStage(confirmed)).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(writes).toEqual([]);
  });
});
