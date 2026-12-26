import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/metaverse",
  testMatch: "*.spec.ts",
  outputDir: "node_modules/.cache/metaverse-test-results",
  timeout: 45_000,
  use: {
    baseURL: process.env.METAVERSE_E2E_URL || "http://127.0.0.1:3400",
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium", channel: "chrome" } },
  ],
});
