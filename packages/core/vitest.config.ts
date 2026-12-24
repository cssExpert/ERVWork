import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: "@ervwork/testing/global-setup",
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "", STORAGE_BUCKET: "ervwork-test" },
    testTimeout: 20_000,
  },
});
