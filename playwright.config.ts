import { defineConfig } from "@playwright/test";

const test = process.env.TEST_DATABASE_URL;
if (!test) throw new Error("Run through `pnpm test:e2e`, which loads .env");

// A separate port, database and Redis index, so a run never touches development data.
const APP_URL = "http://localhost:3101";
const server = { DATABASE_URL: test, REDIS_URL: `${process.env.REDIS_URL}/1`, APP_URL, STORAGE_BUCKET: "ervwork-test", NODE_ENV: "production" };
Object.assign(process.env, { DATABASE_URL: test });

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  workers: 5,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"]],
  use: { baseURL: APP_URL, trace: "retain-on-failure" },
  webServer: [
    { command: "pnpm --filter @ervwork/web exec next start -p 3101", url: `${APP_URL}/icon.svg`, env: server },
    { command: "pnpm --filter @ervwork/worker start", wait: { stdout: /worker ready/ }, env: server },
  ],
});
