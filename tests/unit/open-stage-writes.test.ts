import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { withLock } = vi.hoisted(() => ({ withLock: vi.fn() }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { assignMatchToCourt, moveMatchToCourt, removeMatchAssignment } from "@/src/tournament/court-assignments";
import { storeMatchResult } from "@/src/tournament/match-results";

/** Finds no rows and records the condition of every query. Any write throws, because the transaction has no write methods. */
function createTransaction() {
  const conditions: { sql: string; params: unknown[] }[] = [];
  const query = {
    leftJoin: () => query,
    innerJoin: () => query,
    where: (condition: SQL) => { conditions.push(new PgDialect().sqlToQuery(condition)); return { limit: async () => [] }; }
  };
  return { conditions, tx: { select: () => ({ from: () => query }) } };
}
const changes = [
  ["assign", () => assignMatchToCourt("match", "court")],
  ["move", () => moveMatchToCourt("match", "court")],
  ["remove", () => removeMatchAssignment("match")]
] as const;

beforeEach(() => { vi.resetAllMocks(); });

describe.each(changes)("%s court assignment", (_name, change) => {
  it.each(["setup", "finalized"])("is refused in stage %s without reading matches", async (currentStage) => {
    const { conditions, tx } = createTransaction();
    withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage }));
    expect(await change()).toMatchObject({ ok: false, message: expect.stringContaining("available only while") });
    expect(conditions).toEqual([]);
  });

  it.each([["groups", ["groups"]], ["semifinals", ["semifinals"]], ["final_stage", ["final", "third_place"]]])("in stage %s finds only %s matches", async (currentStage, matchStages) => {
    const { conditions, tx } = createTransaction();
    withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage }));
    expect((await change()).ok).toBe(false);
    expect(conditions[0]!.sql).toMatch(/"matches"\."stage" in \(\$\d+(, \$\d+)*\)/);
    expect(conditions[0]!.params).toEqual(["match", "tournament", ...matchStages]);
  });
});

it("stores a result only for a match of the given open stages", async () => {
  const { conditions, tx } = createTransaction();
  const error = await storeMatchResult(tx as never, { tournamentId: "tournament", matchId: "match", stages: ["final"], score: [], replaceExisting: true });
  expect(error).toContain("could not be found in the open stage");
  expect(conditions[0]!.sql).toMatch(/"matches"\."stage" in \(\$\d+\)/);
  expect(conditions[0]!.params).toEqual(["match", "tournament", "final"]);
});
