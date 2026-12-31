import { getTableName, type SQL, type Table } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { withLock } = vi.hoisted(() => ({ withLock: vi.fn() }));
vi.mock("@/src/db", () => ({ db: {} }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { resetTournament } from "@/src/tournament/resets";

/** Records every write in order, with the parameters of its condition. */
function createTransaction() {
  const writes: { write: string; params: unknown[]; values?: object }[] = [];
  const params = (condition: SQL) => new PgDialect().sqlToQuery(condition).params;
  const tx = {
    delete: (table: Table) => ({ where: async (condition: SQL) => { writes.push({ write: `delete ${getTableName(table)}`, params: params(condition) }); } }),
    update: (table: Table) => ({ set: (values: object) => ({ where: async (condition: SQL) => { writes.push({ write: `update ${getTableName(table)}`, params: params(condition), values }); } }) }),
    // The subquery for the teams of this tournament: its condition stands in for the whole query.
    select: () => ({ from: () => ({ where: (condition: SQL) => condition }) })
  };
  return { writes, tx };
}
const progress = ["delete matches", "delete lot_decisions", "delete placements"];

beforeEach(() => { vi.resetAllMocks(); });

describe("resetTournament", () => {
  it.each([
    ["results", [...progress, "update tournaments"]],
    ["groups", [...progress, "delete team_groups", "update tournaments"]],
    ["teams", [...progress, "delete teams", "update tournaments"]],
    ["everything", ["delete tournaments"]]
  ] as const)("%s deletes only its own scope, in any stage", async (kind, expected) => {
    for (const currentStage of ["setup", "groups", "semifinals", "final_stage", "finalized"]) {
      const { writes, tx } = createTransaction();
      withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage }));
      expect(await resetTournament(kind, "tournament")).toMatchObject({ ok: true });
      expect(writes.map(({ write }) => write)).toEqual(expected);
      for (const { params } of writes) expect(params).toEqual(["tournament"]);
      const update = writes.find(({ write }) => write === "update tournaments");
      if (update) expect(Object.keys(update.values!).sort()).toEqual(["currentStage", "updatedAt"]);
      if (update) expect(update.values).toMatchObject({ currentStage: "setup" });
    }
    // No stage restriction is passed to the lock.
    expect(withLock.mock.calls.every((call) => call.length === 1)).toBe(true);
  });

  it("changes nothing when the current tournament is not the confirmed one", async () => {
    const { writes, tx } = createTransaction();
    withLock.mockImplementation((operation) => operation(tx, { id: "newer", currentStage: "groups" }));
    expect(await resetTournament("everything", "tournament")).toMatchObject({ ok: false, message: expect.stringContaining("nothing was reset") });
    expect(writes).toEqual([]);
  });
});
