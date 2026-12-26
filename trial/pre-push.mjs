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

function runNode(args, env = {}) {
  const result = spawnSync(process.execPath, args, {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const vitest = "node_modules/vitest/vitest.mjs";
const playwright = "node_modules/@playwright/test/cli.js";

// 1. 전체 Vitest 단위 + PGlite 통합 테스트 (tests/**/*.test.ts 자동 포함)
console.log("\n[pre-push] 1/5 Running all Vitest unit & integration tests...");
run(vitest, ["run"]);

// 2. 배포 격리 테스트 (admin, stock-sim, finance-sim, metaverse)
console.log("\n[pre-push] 2/5 Running production isolation tests...");
runNode(["--test", "production/check.test.mjs"]);

// 3. WebKit 실행 가능 여부 확인 (Windows 정책 차단 또는 DLL 누락 시 Chrome 폴백)
let webkitUnavailable = false;
if (process.platform === "win32") {
  try {
    const probe = await webkit.launch();
    await probe.close();
  } catch (error) {
    const msg = String(error);
    const isWindowsEnvBlock =
      msg.includes("exitCode=3236495362") ||
      msg.includes("exitCode=3221225781") ||
      msg.includes("Executable doesn't exist");
    if (!isWindowsEnvBlock) throw error;
    console.warn(
      "[pre-push] WebKit unavailable on this Windows host. Falling back to Chrome mobile viewport.",
    );
    webkitUnavailable = true;
  }
}

// 4. Playwright 이벤트·안내 테스트 (guidance.spec.ts + market.spec.ts)
console.log("\n[pre-push] 3/5 Running Playwright events & guidance tests...");
const server = createServer();
await new Promise((resolve, reject) =>
  server.once("error", reject).listen(0, "127.0.0.1", resolve),
);
const port = server.address().port;
await new Promise((resolve) => server.close(resolve));
run(
  playwright,
  [
    "test",
    "-c",
    "playwright.events.config.ts",
    "--project=mobile-android",
    webkitUnavailable ? "--project=iphone-chrome" : "--project=mobile-webkit",
    "--workers=2",
    "--reporter=list",
  ],
  { YFL_EVENTS_PORT: String(port) },
);

// 5. Playwright 로딩 복구 테스트 (loading/recovery.spec.ts)
console.log("\n[pre-push] 4/5 Running Playwright loading recovery tests...");
const loadingProjects = webkitUnavailable
  ? ["--project=chromium"]
  : ["--project=chromium", "--project=webkit"];
run(playwright, [
  "test",
  "-c",
  "playwright.loading.config.ts",
  ...loadingProjects,
  "--reporter=list",
]);

// 6. 모바일 수업 플로우 테스트 (class-flow) + WebKit 가능 시 browser 스펙
console.log("\n[pre-push] 5/5 Running class-flow browser tests...");
for (const browser of ["chrome", webkitUnavailable ? "iphone-chrome" : "webkit"]) {
  console.log("Class flow:", browser);
  run(vitest, ["run", "--config", "tests/class-flow/vitest.config.mts"], {
    CLASS_FLOW_BROWSER: browser,
  });
}

if (!webkitUnavailable) {
  console.log("\n[pre-push] Running Playwright mobile browser tests...");
  run(playwright, ["test", "-c", "playwright.config.ts", "--reporter=list"]);
}

// 선택적 라이브 메타버스 E2E (운영 DB 오용 방지를 위해 METAVERSE_E2E_URL 지정 시 실행)
if (process.env.METAVERSE_E2E_URL) {
  console.log(
    `\n[pre-push] Running live Metaverse E2E against ${process.env.METAVERSE_E2E_URL}...`,
  );
  run(playwright, [
    "test",
    "-c",
    "playwright.metaverse.config.ts",
    "--reporter=list",
  ]);
} else {
  console.log(
    "\n[pre-push] Note: Live metaverse E2E skipped (offline PGlite integration tests already ran). Set METAVERSE_E2E_URL to include live browser E2E.",
  );
}
