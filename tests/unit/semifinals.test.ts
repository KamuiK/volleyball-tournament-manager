import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadTables, withLock } = vi.hoisted(() => ({ loadTables: vi.fn(), withLock: vi.fn() }));
vi.mock("@/src/tournament/group-tables", () => ({ loadGroupTables: loadTables }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { lotDecisions, matches, tournaments } from "@/src/db/schema";
import { clearObsoleteLotOutcomes, saveLotOutcome, startSemifinals } from "@/src/tournament/semifinals";

const rows = (text: string) => text.split(" ").map((item) => ({ teamId: item[1], teamName: `Team ${item[1]}`, rank: Number(item[0]), tied: item.endsWith("="), byLot: item.endsWith("*") }));
const table = (letter: string, text: string, openMatches = 0) => ({ id: `group-${letter}`, group: `Group ${letter}`, matchCount: 10, openMatches, rows: rows(text) });

/** Records writes; the real SQL is covered by semifinals.database.test.ts. */
function useTransaction(existingSemifinals: object[] = [], storedLots: object[] = []) {
  const writes: [string, unknown, unknown?][] = [];
  const tx = {
    select: () => ({ from: () => ({ where: () => Object.assign(Promise.resolve([{ sequence: 20 }]), { limit: async () => existingSemifinals }) }) }),
    delete: (target: unknown) => ({ where: () => { writes.push(["delete", target]); return Object.assign(Promise.resolve(), { returning: async () => storedLots }); } }),
    insert: (target: unknown) => ({ values: async (values: unknown) => { writes.push(["insert", target, values]); } }),
    update: (target: unknown) => ({ set: (values: unknown) => ({ where: async () => { writes.push(["update", target, values]); } }) })
  };
  withLock.mockImplementation((operation) => operation(tx, { id: "tournament" }));
  return { tx, writes };
}

beforeEach(() => { vi.resetAllMocks(); });

describe("recording a lot outcome", () => {
  it("replaces the group's outcome with one row per final rank, under the group-stage lock", async () => {
    const { tx, writes } = useTransaction();
    loadTables.mockResolvedValue([table("A", "1A 2B= 2C= 2D="), table("B", "1V 2W")]);
    expect((await saveLotOutcome("Group A", ["D", "B", "C"], false)).ok).toBe(true);
    expect(loadTables).toHaveBeenCalledWith(tx, "tournament");
    expect(writes).toEqual([["delete", lotDecisions], ["insert", lotDecisions, [
      { tournamentId: "tournament", groupId: "group-A", rankPosition: 2, teamId: "D", lotRank: 1 },
      { tournamentId: "tournament", groupId: "group-A", rankPosition: 3, teamId: "B", lotRank: 2 },
      { tournamentId: "tournament", groupId: "group-A", rankPosition: 4, teamId: "C", lotRank: 3 }
    ]]]);
    expect(withLock).toHaveBeenCalledExactlyOnceWith(expect.any(Function), false, "groups", expect.stringContaining("only during the group stage"));
  });

  it("changes a recorded outcome only on purpose", async () => {
    const { writes } = useTransaction();
    loadTables.mockResolvedValue([table("A", "1A* 2B* 3C")]);
    expect(await saveLotOutcome("Group A", ["B", "A"], false)).toMatchObject({ ok: false, message: expect.stringContaining("already recorded") });
    expect(writes).toEqual([]);
    expect((await saveLotOutcome("Group A", ["B", "A"], true)).ok).toBe(true);
    expect(writes).toHaveLength(2);
  });

  it.each([
    ["an unknown group", "1A= 1B=", 0, "Group B", ["A", "B"], "could not be found"],
    ["an incomplete group", "1A= 1B=", 2, "Group A", ["A", "B"], "Complete every Group A match"],
    ["no tie", "1A 2B 3C= 3D=", 0, "Group A", ["C", "D"], "no tie"],
    ["a missing team", "1A= 1B= 1C=", 0, "Group A", ["A", "B"], "exactly once"],
    ["a repeated team", "1A= 1B=", 0, "Group A", ["A", "A"], "exactly once"],
    ["a team outside the tie", "1A= 1B= 3C", 0, "Group A", ["A", "C"], "exactly once"]
  ])("rejects %s without writing", async (_name, text, open, group, order, message) => {
    const { writes } = useTransaction();
    loadTables.mockResolvedValue([table("A", text, open)]);
    expect(await saveLotOutcome(group, order, false)).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(writes).toEqual([]);
  });

  it("clears only outcomes that no longer apply to the standings", async () => {
    const { tx, writes } = useTransaction([], [{ id: "lot" }]);
    loadTables.mockResolvedValue([table("A", "1A* 2B*")]);
    expect(await clearObsoleteLotOutcomes(tx as never, "tournament")).toEqual([]);
    expect(writes).toEqual([]);
    loadTables.mockResolvedValue([table("A", "1A 2B")]);
    expect(await clearObsoleteLotOutcomes(tx as never, "tournament")).toEqual(["Group A"]);
    expect(writes).toEqual([["delete", lotDecisions]]);
    expect(await clearObsoleteLotOutcomes(useTransaction().tx as never, "tournament")).toEqual([]);
  });
});

describe("starting the semifinals", () => {
  const complete = [table("A", "1A 2B 3C"), table("B", "1V* 2W* 3X")];

  it("changes the stage and creates A1–B2 and B1–A2 under the group-stage lock", async () => {
    const { writes } = useTransaction();
    loadTables.mockResolvedValue(complete);
    expect((await startSemifinals(["A", "W", "V", "B"])).ok).toBe(true);
    expect(writes).toEqual([
      ["update", tournaments, expect.objectContaining({ currentStage: "semifinals" })],
      ["insert", matches, [
        { tournamentId: "tournament", stage: "semifinals", sequence: 21, homeTeamId: "A", awayTeamId: "W" },
        { tournamentId: "tournament", stage: "semifinals", sequence: 22, homeTeamId: "V", awayTeamId: "B" }
      ]]
    ]);
    expect(withLock).toHaveBeenCalledExactlyOnceWith(expect.any(Function), false, "groups", expect.stringContaining("only from the group stage"));
  });

  it.each([
    ["an open match", [table("A", "1A 2B", 1), complete[1]], ["A", "W", "V", "B"], [], "1 of 10 matches"],
    ["an unresolved tie", [table("A", "1A= 1B="), complete[1]], ["A", "W", "V", "B"], [], "record the lot outcome"],
    ["qualifiers other than the confirmed ones", complete, ["B", "W", "V", "A"], [], "qualified teams changed"],
    ["existing semifinals", complete, ["A", "W", "V", "B"], [{ id: "match" }], "already exist"]
  ])("rejects %s without writing", async (_name, tables, confirmed, existing, message) => {
    const { writes } = useTransaction(existing);
    loadTables.mockResolvedValue(tables);
    expect(await startSemifinals(confirmed)).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(writes).toEqual([]);
  });
});
