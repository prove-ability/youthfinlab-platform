import { webkit } from "@playwright/test";
import { createServer } from "node:net";
import { spawnSync } from "node:child_process";

function run(script, args, env = {}) {
  const result = spawnSync(process.execPath, [script, ...args], {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const vitest = "node_modules/vitest/vitest.mjs";
run(vitest, [
  "run",
  "tests/platform.test.ts",
  "tests/market-scenario.test.ts",
  "tests/session.test.ts",
  "tests/stock-public-assets.test.ts",
  "tests/worker-pool.test.ts",
]);
// Avoid using another checkout's preview server.
let fallback = false;
if (process.platform === "win32") {
  try {
    const probe = await webkit.launch();
    await probe.close();
  } catch (error) {
    // Windows Application Control blocks the WebKit executable on some machines.
    if (!String(error).includes("exitCode=3236495362,")) throw error;
    console.warn(
      "WebKit blocked by Windows. Testing iPhone viewport on Chrome only.",
    );
    fallback = true;
  }
}
const server = createServer();
await new Promise((resolve, reject) =>
  server.once("error", reject).listen(0, "127.0.0.1", resolve),
);
const port = server.address().port;
await new Promise((resolve) => server.close(resolve));
run(
  "node_modules/@playwright/test/cli.js",
  [
    "test",
    "-c",
    "playwright.events.config.ts",
    "guidance.spec.ts",
    "--project=mobile-android",
    fallback ? "--project=iphone-chrome" : "--project=mobile-webkit",
    "--workers=1",
    "--reporter=list",
  ],
  { YFL_EVENTS_PORT: String(port) },
);
for (const browser of ["chrome", fallback ? "iphone-chrome" : "webkit"]) {
  console.log("Class flow:", browser);
  run(vitest, ["run", "--config", "tests/class-flow/vitest.config.mts"], {
    CLASS_FLOW_BROWSER: browser,
  });
}
