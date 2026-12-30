import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { connect, query, release, selects } = vi.hoisted(() => ({ connect: vi.fn(), query: vi.fn(), release: vi.fn(), selects: { global: 0 } }));
vi.mock("@neondatabase/serverless", () => ({ Pool: class { connect = connect; } }));
vi.mock("drizzle-orm/neon-serverless", async () => {
  const { tournaments } = await import("@/src/db/schema");
  const rows = (result: object[]): unknown => new Proxy(Promise.resolve(result), {
    get: (promise, property) => property === "then" ? promise.then.bind(promise) : () => rows(result)
  });
  const current = [{ id: "tournament", name: "Summer Cup", currentStage: "finalized", thirdPlaceEnabled: false }];
  return {
    drizzle: (client: object) => ({
      select: () => {
        if (!("release" in client)) selects.global++;
        return { from: (table: unknown) => rows(table === tournaments ? current : []) };
      }
    })
  };
});

import { readSnapshot } from "@/src/db";
import { loadPublicSnapshot } from "@/src/tournament/public-data";
import { publicSections, type PublicSection } from "@/src/tournament/public-sections";

let client: EventEmitter;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("DATABASE_URL", "postgres://unused.invalid/none");
  selects.global = 0;
  client = Object.assign(new EventEmitter(), { query, release });
  connect.mockResolvedValue(client);
});

describe("public snapshot", () => {
  it.each(Object.keys(publicSections) as PublicSection[])("reads all %s data on the snapshot connection", async (section) => {
    expect((await loadPublicSnapshot(section)).data).not.toBeNull();
    expect(selects.global).toBe(0);
    expect(query.mock.calls.map(([text]) => text)).toEqual(["begin isolation level repeatable read read only", "commit"]);
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("survives a connection that drops during a read or while closing, and leaves no listener behind otherwise", async () => {
    await expect(readSnapshot(async () => {
      client.emit("error", new Error("terminated"));
      throw new Error("terminated");
    })).rejects.toThrow("terminated");
    expect(() => client.emit("error", new Error("closing"))).not.toThrow();
    client.removeAllListeners();
    await readSnapshot(async () => "data");
    expect(client.listenerCount("error")).toBe(0);
  });

  it("discards the connection when BEGIN or a read fails, so that the pool recovers", async () => {
    query.mockRejectedValueOnce(new Error("connection lost"));
    await expect(readSnapshot(async () => "never")).rejects.toThrow("connection lost");
    expect(release).toHaveBeenLastCalledWith(true);
    await expect(readSnapshot(async () => { throw new Error("read failed"); })).rejects.toThrow("read failed");
    expect(release).toHaveBeenLastCalledWith(true);
    await expect(readSnapshot(async () => "data")).resolves.toBe("data");
    expect(release).toHaveBeenCalledTimes(3);
  });
});
