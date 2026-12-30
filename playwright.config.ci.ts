import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["auth.spec.ts", "home.spec.ts", "public.spec.ts"],
  retries: 0,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3217",
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3217",
    url: "http://127.0.0.1:3217",
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      // Public pages read the database. An empty value keeps a local .env file from supplying one.
      DATABASE_URL: "",
      AUTH_SECRET: randomBytes(32).toString("base64url"),
      AUTH_GITHUB_ID: "playwright-only-client-id",
      AUTH_GITHUB_SECRET: "playwright-only-client-secret",
      ORGANIZER_GITHUB_LOGINS: "playwright-authorized-user",
    },
  },
});
