import { readFile, rm } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const developmentBranchId = "br-small-glade-bcthjk5b";
const developmentEndpointId = "ep-shy-butterfly-bc1g9dh1";
const mainBranchId = "br-lively-scene-bcxeiawe";
const mainEndpointId = "ep-flat-brook-bc15v3bg";

function isConfirmedDevelopmentNeonTarget(environment) {
  if (
    environment.WP04_CONFIRMED_DEVELOPMENT_DATABASE !== "1" ||
    environment.WP04_CONFIRMED_NEON_BRANCH_ID !== developmentBranchId ||
    environment.WP04_CONFIRMED_NEON_ENDPOINT_ID !== developmentEndpointId ||
    environment.WP04_CONFIRMED_NEON_BRANCH_ID === mainBranchId ||
    environment.WP04_CONFIRMED_NEON_ENDPOINT_ID === mainEndpointId ||
    typeof environment.DATABASE_URL !== "string"
  ) return false;

  try {
    const connectionHost = new URL(environment.DATABASE_URL).hostname;
    const endpointHost = connectionHost.replace(/-pooler(?=\.)/, "");
    return endpointHost.split(".", 1)[0] === developmentEndpointId;
  } catch {
    return false;
  }
}

export default async function globalTeardown(config) {
  const metadata = config.metadata ?? {};
  const fixtureFile = metadata.wp04FixtureFile;
  const sessionFile = metadata.wp04SessionFile;
  if (typeof fixtureFile !== "string") throw new Error("WP-04 fixture cleanup metadata is unavailable.");

  let fixture;
  try {
    fixture = JSON.parse(await readFile(fixtureFile, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw new Error("WP-04 fixture cleanup metadata could not be read.");
  }

  let fixtureRemoved = false;
  try {
    if (fixture) {
      const webServers = Array.isArray(config.webServer) ? config.webServer : [config.webServer];
      const serverConfig = webServers.find((server) => server?.command?.includes("setup-server.mjs"));
      const environment = serverConfig?.env ?? {};
      if (!isConfirmedDevelopmentNeonTarget(environment)) {
        throw new Error("Development target confirmation failed; global teardown did not query or delete data.");
      }
      if (
        typeof fixture.id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fixture.id) ||
        fixture.name !== `WP04 E2E ${fixture.id}`
      ) {
        throw new Error("WP-04 fixture cleanup metadata is invalid; no database deletion was attempted.");
      }
      const sql = neon(environment.DATABASE_URL);
      await sql`delete from tournaments where id = ${fixture.id} and name = ${fixture.name}`;
    }
    fixtureRemoved = true;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "WP-04 fixture cleanup failed."}\n`);
    throw error;
  } finally {
    if (typeof sessionFile === "string") await rm(sessionFile, { force: true });
    if (fixtureRemoved) await rm(fixtureFile, { force: true });
  }
}
