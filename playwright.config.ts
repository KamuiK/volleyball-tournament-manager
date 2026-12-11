import { defineConfig } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  developmentBranchId,
  developmentEndpointId
} from "./tests/support/development-neon-target.mjs";

const e2eAuthSecret = randomBytes(32).toString("base64url");
const e2eSessionFile = join(tmpdir(), `wp04-e2e-session-${randomUUID()}.token`);
const e2eFixtureFile = join(tmpdir(), `wp04-e2e-fixture-${randomUUID()}.json`);

export default defineConfig({
  metadata: { wp04SessionFile: e2eSessionFile, wp04FixtureFile: e2eFixtureFile },
  testDir: "./tests/e2e",
  retries: 0,
  workers: 1,
  globalTeardown: "./tests/e2e/global-teardown.mjs",
  use: {
    baseURL: "http://127.0.0.1:3217",
  },
  webServer: {
    command: "node tests/e2e/setup-server.mjs",
    url: "http://127.0.0.1:3217",
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      AUTH_SECRET: e2eAuthSecret,
      AUTH_GITHUB_ID: "playwright-only-client-id",
      AUTH_GITHUB_SECRET: "playwright-only-client-secret",
      ORGANIZER_GITHUB_LOGINS: "playwright-authorized-user",
      WP04_CONFIRMED_DEVELOPMENT_DATABASE: "1",
      WP04_CONFIRMED_NEON_BRANCH_ID: developmentBranchId,
      WP04_CONFIRMED_NEON_ENDPOINT_ID: developmentEndpointId,
      WP04_E2E_SESSION_FILE: e2eSessionFile,
      WP04_E2E_FIXTURE_FILE: e2eFixtureFile,
    },
  },
});
