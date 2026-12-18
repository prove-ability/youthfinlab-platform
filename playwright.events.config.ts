import { defineConfig, devices } from "@playwright/test";
const port = Number(process.env.YFL_EVENTS_PORT || 14313);
export default defineConfig({
  testDir: "./tests/events",
  testMatch: "**/*.spec.ts",
  outputDir: "node_modules/.cache/event-test-results",
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [
    {
      name: "mobile-android",
      use: { ...devices["Pixel 7"], channel: "chrome" },
    },
    ...(process.env.YFL_EVENTS_PORT
      ? [
          {
            name: "iphone-chrome",
            use: {
              ...devices["iPhone 13"],
              defaultBrowserType: "chromium" as const,
              channel: "chrome",
            },
          },
        ]
      : []),
    { name: "mobile-webkit", use: { ...devices["iPhone 13"] } },
    {
      name: "desktop-chromium",
      use: {
        browserName: "chromium",
        channel: "chrome",
        viewport: { width: 1280, height: 900 },
      },
    },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js --config tests/events/vite.config.mts --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/tests/events/index.html`,
    reuseExistingServer: !process.env.YFL_EVENTS_PORT,
  },
});
