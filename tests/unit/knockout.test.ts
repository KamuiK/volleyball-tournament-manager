import { beforeEach, describe, expect, it, vi } from "vitest";

const { store, withLock } = vi.hoisted(() => ({ store: vi.fn(), withLock: vi.fn() }));
vi.mock("@/src/db", () => ({ db: {} }));
vi.mock("@/src/tournament/match-results", () => ({ storeMatchResult: store }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { matches, tournaments } from "@/src/db/schema";
import { finalizeTournament, saveKnockoutResult, setThirdPlaceEnabled, startFinalStage } from "@/src/tournament/knockout";
import { openMatchStages } from "@/src/tournament/stage-labels";

const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
const valid = score([21, 15], [15, 21], [11, 9]);

beforeEach(() => { vi.resetAllMocks(); });

describe("open match stages", () => {
  it("opens exactly the matches of the current stage", () => {
    expect(openMatchStages).toEqual({ setup: [], groups: ["groups"], quarterfinals: [], semifinals: ["semifinals"], final_stage: ["final", "third_place"], finalized: [] });
  });
});

describe("saving a knockout result", () => {
  const useStage = (currentStage: string) => {
    const tx = {};
    withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage }));
    store.mockResolvedValue(null);
    return tx;
  };

  it.each([["semifinals", ["semifinals"]], ["final_stage", ["final", "third_place"]]])("in stage %s stores only %s results, under the lock", async (currentStage, stages) => {
    const tx = useStage(currentStage);
    expect((await saveKnockoutResult("match", valid, true)).ok).toBe(true);
    expect(store).toHaveBeenCalledExactlyOnceWith(tx, { tournamentId: "tournament", matchId: "match", stages, score: valid, replaceExisting: true });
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

type Row = Record<string, unknown>;
const row = (id: string, home: string, away: string, winner: string | null, stage = "semifinals"): Row[] => {
  const base = { id, stage, resultType: winner ? "normal" : "unplayed", homeTeamId: home, homeTeamName: `Team ${home}`, awayTeamId: away, awayTeamName: `Team ${away}`, winnerTeamId: winner, courtId: null, courtName: null, assignmentActive: false };
  return winner ? [10, 11].map((points) => ({ ...base, homePoints: winner === home ? 21 : points, awayPoints: winner === home ? points : 21 })) : [{ ...base, homePoints: null, awayPoints: null }];
};
/** Records writes; the real SQL is covered by knockout.database.test.ts. */
function useTransaction(rows: Row[], tournament: object = {}) {
  const writes: [string, unknown, unknown][] = [];
  const query = { leftJoin: () => query, where: () => Object.assign(Promise.resolve([{ sequence: 22 }]), { orderBy: async () => rows, limit: async () => rows.filter((item) => item.stage === "third_place" && item.resultType !== "unplayed") }) };
  const tx = {
    select: () => ({ from: () => query }),
    delete: (target: unknown) => ({ where: async () => { writes.push(["delete", target, null]); } }),
    insert: (target: unknown) => ({ values: async (values: unknown) => { writes.push(["insert", target, values]); } }),
    update: (target: unknown) => ({ set: (values: unknown) => ({ where: async () => { writes.push(["update", target, values]); } }) })
  };
  withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage: "semifinals", thirdPlaceEnabled: false, ...tournament }));
  return writes;
}
const complete = [...row("sf1", "A", "W", "W"), ...row("sf2", "V", "B", "V")];

describe("starting the final stage", () => {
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

describe("third-place match", () => {
  const thirdPlaceValues = { tournamentId: "tournament", stage: "third_place", isThirdPlace: true, sequence: 23, homeTeamId: "A", awayTeamId: "B" };
  const inFinalStage = [...complete, ...row("final", "W", "V", null, "final")];

  it("is created with the final when enabled", async () => {
    const writes = useTransaction(complete, { thirdPlaceEnabled: true });
    expect((await startFinalStage(["W", "V"])).ok).toBe(true);
    expect(writes.map(([kind]) => kind)).toEqual(["update", "insert", "insert"]);
    expect(writes[2]).toEqual(["insert", matches, thirdPlaceValues]);
  });

  it("is created when enabled during the final stage, but not before", async () => {
    let writes = useTransaction(inFinalStage, { currentStage: "final_stage" });
    expect((await setThirdPlaceEnabled(true, false)).ok).toBe(true);
    expect(writes).toEqual([["insert", matches, thirdPlaceValues], ["update", tournaments, expect.objectContaining({ thirdPlaceEnabled: true })]]);
    writes = useTransaction([], { currentStage: "groups" });
    expect((await setThirdPlaceEnabled(true, false)).ok).toBe(true);
    expect(writes.map(([kind]) => kind)).toEqual(["update"]);
  });

  it("is deleted when disabled, but a saved result only with confirmation", async () => {
    const enabled = { currentStage: "final_stage", thirdPlaceEnabled: true };
    let writes = useTransaction([...inFinalStage, ...row("third", "A", "B", null, "third_place")], enabled);
    expect((await setThirdPlaceEnabled(false, false)).ok).toBe(true);
    expect(writes).toEqual([["delete", matches, null], ["update", tournaments, expect.objectContaining({ thirdPlaceEnabled: false })]]);

    const completed = [...inFinalStage, ...row("third", "A", "B", "A", "third_place")];
    writes = useTransaction(completed, enabled);
    expect(await setThirdPlaceEnabled(false, false)).toMatchObject({ ok: false, message: expect.stringContaining("saved result") });
    expect(writes).toEqual([]);
    expect((await setThirdPlaceEnabled(false, true)).ok).toBe(true);
    expect(writes.map(([kind]) => kind)).toEqual(["delete", "update"]);
  });

  it("changes nothing after finalization or when the setting already applies", async () => {
    const writes = useTransaction([], { currentStage: "finalized" });
    expect(await setThirdPlaceEnabled(true, true)).toMatchObject({ ok: false, message: expect.stringContaining("finalized") });
    useTransaction([], { currentStage: "final_stage" });
    expect((await setThirdPlaceEnabled(false, true)).ok).toBe(true);
    expect(writes).toEqual([]);
  });
});

describe("finalizing the tournament", () => {
  // Team A lost its semifinal by 21 points and team B by 21 points, so without a match both are third.
  const decided = [...complete, ...row("final", "W", "V", "V", "final")];
  const placed = (...items: [number, string][]) => items.map(([place, teamId]) => ({ place, teamId }));
  const joint = placed([1, "V"], [2, "W"], [3, "A"], [3, "B"]);

  it("locks the final stage with the confirmed placements", async () => {
    const writes = useTransaction(decided, { currentStage: "final_stage" });
    expect((await finalizeTournament(joint)).ok).toBe(true);
    expect(writes).toEqual([["update", tournaments, expect.objectContaining({ currentStage: "finalized" })]]);
    expect(withLock).toHaveBeenCalledExactlyOnceWith(expect.any(Function), false, "final_stage", expect.stringContaining("only from the final stage"));
  });

  it.each([
    ["a final without a result", [...complete, ...row("final", "W", "V", null, "final")], false, joint, "The final has no result"],
    ["an open third-place match", [...decided, ...row("third", "A", "B", null, "third_place")], true, joint, "third-place match has no result"],
    ["other teams than confirmed", decided, false, placed([1, "W"], [2, "V"], [3, "A"], [3, "B"]), "placements changed"],
    ["a joint third place that became third and fourth", [...decided, ...row("third", "A", "B", "A", "third_place")], true, joint, "placements changed"],
    ["missing placements", decided, false, [], "placements changed"]
  ])("rejects %s without writing", async (_name, rows, thirdPlaceEnabled, confirmed, message) => {
    const writes = useTransaction(rows, { currentStage: "final_stage", thirdPlaceEnabled });
    expect(await finalizeTournament(confirmed)).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(writes).toEqual([]);
  });
});
