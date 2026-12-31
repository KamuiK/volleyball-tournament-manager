import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

function createDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL must be set to connect to the database.");
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000
  });
  return { db: drizzle(pool, { schema }), pool };
}

let resources: ReturnType<typeof createDatabase> | undefined;
function getResources() {
  resources ??= createDatabase();
  return resources;
}

// Delay configuration access until a query is made. This lets anonymous routes
// and build-time page collection load without a database connection. Keep one
// small pool per warm Node.js server instance; Drizzle releases transaction
// clients, and the pool is closed explicitly only by verification code.
export const db = new Proxy({} as ReturnType<typeof createDatabase>["db"], {
  get(_target, property) {
    const instance = getResources().db;
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  }
});
export type Database = ReturnType<typeof createDatabase>["db"];

/**
 * Runs reads in one read-only database snapshot. Unlike `db.transaction`, which never returns its connection to the
 * pool when BEGIN fails, this always releases it and discards a connection that failed.
 */
export async function readSnapshot<T>(read: (executor: Database) => Promise<T>): Promise<T> {
  const client = await getResources().pool.connect();
  // The pool stops listening while a client is in use. A dropped connection also rejects the running query, which
  // reports it; without a listener the same event would be an uncaught exception.
  const ignoreError = () => {};
  client.on("error", ignoreError);
  let failed = true;
  try {
    await client.query("begin isolation level repeatable read read only");
    const result = await read(drizzle(client, { schema }) as unknown as Database);
    await client.query("commit");
    failed = false;
    return result;
  } finally {
    client.release(failed);
    // A discarded client keeps the listener, because it can still report errors while it closes.
    if (!failed) client.off("error", ignoreError);
  }
}

export async function closeDatabasePoolForTests() {
  if (resources) {
    await resources.pool.end();
    resources = undefined;
  }
}
