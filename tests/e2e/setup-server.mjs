import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import { encode } from "@auth/core/jwt";
import { neon } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "../support/development-neon-target.mjs";

const fixturePrefix = "WP04 E2E";
const cookieName = "authjs.session-token";
const sessionFile = process.env.WP04_E2E_SESSION_FILE;
const fixtureFile = process.env.WP04_E2E_FIXTURE_FILE;
let fixtureId;
let fixtureName;
let sql;
let server;
let cleanupPromise;
let shutdownPromise;

function safeFailure(message) {
  process.stderr.write(`${message}\n`);
}

async function prepareFixture() {
  if (!isConfirmedDevelopmentNeonTarget(process.env)) {
    throw new Error("Development Neon target confirmation failed; no database query or write was attempted.");
  }
  if (!sessionFile || !fixtureFile || !process.env.AUTH_SECRET) {
    throw new Error("E2E server-only authentication setup is incomplete; no database query or write was attempted.");
  }

  sql = neon(process.env.DATABASE_URL);
  let existingRows;
  try {
    existingRows = await sql`select id, name, is_current from tournaments where is_current = true or name like 'WP04 E2E %'`;
  } catch {
    throw new Error("Development database preflight failed; no tournament data was written.");
  }

  const leftover = existingRows.find((row) => row.name.startsWith(`${fixturePrefix} `));
  if (leftover) {
    throw new Error(`Leftover test-owned tournament found: ${leftover.name} (${leftover.id}). Stop and request approval before removing it.`);
  }
  if (existingRows.some((row) => row.is_current)) {
    throw new Error("A current tournament exists on the confirmed development branch; no data was written.");
  }

  fixtureId = randomUUID();
  fixtureName = `${fixturePrefix} ${fixtureId}`;
  await writeFile(fixtureFile, JSON.stringify({ id: fixtureId, name: fixtureName }), { encoding: "utf8", flag: "wx", mode: 0o600 });
  try {
    await sql`with created as (
      insert into tournaments (id, name, current_stage, is_current)
      values (${fixtureId}, ${fixtureName}, 'setup', true)
      returning id
    )
    insert into groups (tournament_id, label)
    select created.id, labels.label
    from created cross join (values ('Group A'), ('Group B')) as labels(label)`;
  } catch {
    fixtureId = undefined;
    fixtureName = undefined;
    throw new Error("Could not create the isolated WP-04 E2E tournament; no existing tournament was changed.");
  }

  const session = await encode({
    token: {
      sub: "wp04-e2e-organizer",
      name: "WP-04 E2E Organizer",
      email: "wp04-e2e@example.invalid",
      githubLogin: "playwright-authorized-user"
    },
    secret: process.env.AUTH_SECRET,
    salt: cookieName
  });
  await writeFile(sessionFile, session, { encoding: "utf8", flag: "wx", mode: 0o600 });
}

async function cleanupFixture() {
  if (cleanupPromise) return cleanupPromise;
  cleanupPromise = (async () => {
    if (server && !server.killed) server.kill("SIGTERM");
    if (fixtureId && fixtureName && sql) {
      try {
        await sql`delete from tournaments where id = ${fixtureId} and name = ${fixtureName}`;
      } catch {
        safeFailure(`Cleanup failed for test-owned tournament ${fixtureName} (${fixtureId}); no other tournament was targeted.`);
        process.exitCode = 1;
      }
    }
    if (sessionFile) {
      try {
        await rm(sessionFile, { force: true });
      } catch {
        safeFailure("Could not remove the temporary E2E session file.");
        process.exitCode = 1;
      }
    }
  })();
  return cleanupPromise;
}

function handleShutdown(signal) {
  if (shutdownPromise) return shutdownPromise;
  shutdownPromise = cleanupFixture().finally(() => {
    if (server && !server.killed) server.kill(signal);
    process.exit(process.exitCode ?? 0);
  });
  return shutdownPromise;
}

async function run() {
  await prepareFixture();
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", "3217"], {
    env: process.env,
    stdio: "inherit"
  });
  const result = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("exit", (code, signal) => resolve({ code, signal }));
  });
  if (result.code !== 0 && result.signal == null) {
    throw new Error("The isolated WP-04 E2E server exited unsuccessfully.");
  }
}

process.once("SIGTERM", () => { void handleShutdown("SIGTERM"); });
process.once("SIGINT", () => { void handleShutdown("SIGINT"); });

try {
  await run();
} catch (error) {
  safeFailure(error instanceof Error ? error.message : "WP-04 E2E setup failed.");
  process.exitCode = 1;
} finally {
  await cleanupFixture();
}
