import { expect, test, type Page } from "@playwright/test";

// Keep the browser compositor and the simulated phone at the same scale.
// In Chrome a mismatch can clip cross-origin frames even when the host fits.
test.use({
  launchOptions: { args: ["--force-device-scale-factor=3"] },
  deviceScaleFactor: 3,
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

test("핀플레이 보안 안내를 읽고 실패한 확인란만 다시 불러온다", async ({ page, baseURL }) => {
  // Only exercise failure states on the local fixture. No real challenge is submitted.
  test.skip(!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  let attempts = 0;
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", (route) => {
    if (++attempts === 1) return route.abort("failed");
    return route.fulfill({
      contentType: "text/javascript",
      body: `let calls = 0;
        window.turnstile = {
          render(host, options) {
            const box = document.createElement("div");
            box.style.width = options.size === "compact" ? "150px" : "300px";
            host.append(box);
            const code = ["600010", "200500", "110620", "200100", "110200"][calls++];
            if (code) {
              box.dataset.handled = String(options["error-callback"](code));
              box.dataset.retry = options.retry;
            } else if (calls === 6) options["before-interactive-callback"]();
            return "test";
          },
          remove() { document.querySelector(".fp-verification > div").replaceChildren(); }
        };`,
    });
  });
  await page.goto("/");
  const panel = page.locator(".fp-verification");
  test.skip((await panel.count()) === 0, "보안 확인이 설정된 로컬 앱에서 실행");
  const nickname = page.getByLabel(/닉네임/);
  await nickname.fill("확인테스트");
  const start = page.getByRole("button", { name: "핀플레이 시작하기" });
  const retry = panel.getByRole("button", { name: "확인란 다시 불러오기" });
  await expect(panel.getByRole("status")).toContainText("불러오지 못했습니다");
  await expect(start).toBeDisabled();
  await retry.tap();
  await expect(panel.getByRole("status")).toContainText("보안 확인에 실패");
  await expect(nickname).toHaveValue("확인테스트");
  expect(attempts).toBe(2);
  await expect(start).toBeDisabled();
  const hint = panel.getByRole("status");
  for (const message of ["보안 확인에 실패", "네트워크 연결", "확인 시간이", "날짜와 시간", "운영자에게"]) {
    await expect(hint).toContainText(message);
    const widget = panel.locator(":scope > div > *");
    await expect(widget).toHaveAttribute("data-handled", "true");
    await expect(widget).toHaveAttribute("data-retry", "never");
    await expect(start).toBeDisabled();
    await retry.tap();
  }
  await expect(hint).toContainText("사람인지 확인하십시오");
  await expect(hint).toBeVisible();
  await expect(nickname).toHaveValue("확인테스트");
  await expect(start).toBeDisabled();
  await expect(panel.locator(":scope > div > *")).toHaveCount(1);
  await expect(retry).toBeVisible();
  await retry.tap();
  await expect(hint).toContainText("오래 걸리고 있습니다", { timeout: 16_000 });
  expect(attempts).toBe(2);
  await expect(retry).toBeVisible();
  await expect(start).toBeDisabled();
});

test("닉네임을 지웠다 다시 써도 로딩 중인 보안 스크립트를 공유하고 완료된 확인을 유지한다", async ({ page, baseURL }) => {
  test.skip(!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  let requests = 0;
  let release!: () => void;
  // Hold the response until React processes both edits, regardless of machine speed.
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", async (route) => {
    requests++;
    await pending;
    await route.fulfill({
      contentType: "text/javascript",
      body: `(() => {
        let renders = 0;
        window.turnstile = {
          render(host, options) {
            const box = document.createElement("div");
            box.dataset.attempt = String(++renders);
            host.append(box);
            options.callback("fixture-only");
            return "fixture";
          },
          remove() { document.querySelector("[data-attempt]")?.remove(); }
        };
      })();`,
    });
  });
  await page.goto("/");
  const panel = page.locator(".fp-verification");
  test.skip((await panel.count()) === 0, "보안 위젯이 설정된 로컬 앱에서 실행");
  const nickname = page.getByLabel(/닉네임/);
  const status = panel.getByRole("status");
  const start = page.getByRole("button", { name: "핀플레이 시작하기" });
  try {
    await nickname.fill("첫이름");
    await expect.poll(() => requests).toBe(1);
    const script = await page.locator('script[src^="https://challenges.cloudflare.com/turnstile/"]').elementHandle();
    await nickname.clear();
    await expect(status).toContainText("닉네임을 입력하면");
    await nickname.fill("다시입력");
    await expect(status).toContainText("보안 확인 중");
    // Browsers can coalesce two requests but still execute both script elements.
    expect(await script?.evaluate((node) => node.isConnected)).toBe(true);
    await expect(start).toBeDisabled();
  } finally {
    release();
  }
  await expect(status).toContainText("보안 확인 완료");
  await expect(start).toBeEnabled();
  await nickname.fill("마지막이름");
  await expect(page.getByText("마지막이름", { exact: true })).toBeVisible();
  await expect(status).toContainText("보안 확인 완료");
  await expect(start).toBeEnabled();
  await expect(panel.locator("[data-attempt]")).toHaveAttribute("data-attempt", "1");
  await expect(page.locator('script[src^="https://challenges.cloudflare.com/turnstile/"]')).toHaveCount(1);
  expect(requests).toBe(1);
});

test("보안 스크립트가 응답하지 않아도 새로고침 없이 다시 시도한다", async ({ page, baseURL }) => {
  test.skip(!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  let requests = 0;
  let release!: () => void;
  const stalled = new Promise<void>((resolve) => { release = resolve; });
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", async (route) => {
    if (++requests === 1) {
      await stalled;
      return route.abort("timedout");
    }
    return route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(host, options) { options.callback("fixture-only"); return "fixture"; },
        remove() {}
      };`,
    });
  });
  await page.goto("/");
  const panel = page.locator(".fp-verification");
  test.skip((await panel.count()) === 0, "보안 위젯이 설정된 로컬 앱에서 실행");
  const nickname = page.getByLabel(/닉네임/);
  const status = panel.getByRole("status");
  try {
    await nickname.fill("로딩확인");
    await expect(status).toContainText("불러오지 못했습니다", { timeout: 17_000 });
    await expect(page.getByRole("button", { name: "핀플레이 시작하기" })).toBeDisabled();
  } finally {
    release();
  }
  await panel.getByRole("button", { name: "확인란 다시 불러오기" }).tap();
  await expect(status).toContainText("보안 확인 완료");
  await expect(nickname).toHaveValue("로딩확인");
  expect(requests).toBe(2);
});

test("체크박스가 닫히면 안내를 갱신하고 교체된 확인란의 늦은 응답을 무시한다", async ({ page, baseURL }) => {
  test.skip(!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `let count = 0;
        window.turnstile = {
          render(host, options) {
            const id = String(++count);
            const box = document.createElement("div");
            box.dataset.widget = id;
            host.append(box);
            // Keep the listener after removal to simulate a queued callback.
            window.addEventListener("fixture-widget-" + id, e => options[e.detail]("fixture-only"));
            return id;
          },
          remove(id) { document.querySelector('[data-widget="' + id + '"]')?.remove(); }
        };`,
    }),
  );
  await page.goto("/");
  const panel = page.locator(".fp-verification");
  test.skip((await panel.count()) === 0, "보안 위젯이 설정된 로컬 앱에서 실행");
  const nickname = page.getByLabel(/닉네임/);
  const status = panel.getByRole("status");
  const start = page.getByRole("button", { name: "핀플레이 시작하기" });
  const fire = (id: number, callback: string) =>
    page.evaluate(({ id, callback }) => {
      window.dispatchEvent(new CustomEvent("fixture-widget-" + id, { detail: callback }));
    }, { id, callback });

  await nickname.fill("안내확인");
  await expect(panel.locator("[data-widget]")).toHaveAttribute("data-widget", "1");
  await fire(1, "before-interactive-callback");
  await expect(status).toContainText("사람인지 확인하십시오");
  await fire(1, "after-interactive-callback");
  await expect(status).toContainText("보안 확인 중");
  await fire(1, "unsupported-callback");
  await expect(status).toContainText("다른 브라우저");
  await fire(1, "callback");
  await fire(1, "after-interactive-callback");
  await expect(status).toContainText("다른 브라우저");
  await expect(start).toBeDisabled();

  await nickname.clear();
  await expect(panel.locator("[data-widget]")).toHaveCount(0);
  await nickname.fill("다시확인");
  await expect(panel.locator("[data-widget]")).toHaveAttribute("data-widget", "2");
  await fire(1, "callback");
  await fire(2, "before-interactive-callback");
  await expect(status).toContainText("사람인지 확인하십시오");
  await expect(start).toBeDisabled();
  await fire(2, "callback");
  await expect(status).toContainText("보안 확인 완료");
  await expect(start).toBeEnabled();
  await fire(2, "expired-callback");
  await expect(start).toBeDisabled();
  await expect(status).toContainText("보안 확인 중");
  await fire(2, "callback");
  await expect(start).toBeEnabled();
});

// Intercept the local action before it can write a guest or consume a real token.
async function openEntryFixture(page: Page, baseURL: string | undefined, fault: 404 | 409 | "network") {
  test.skip(!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  const counts = { documents: 0, actions: 0, scripts: 0 };
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin === origin && url.pathname === "/", (route) => {
    const request = route.request();
    if (request.resourceType() === "document") counts.documents++;
    if (request.method() !== "POST") return route.continue();
    counts.actions++;
    if (fault === "network" || counts.actions > 1) return route.abort("connectionfailed");
    return route.fulfill({
      // Next 16.0 returns 404 and the production build returns 409 for stale actions.
      status: fault,
      headers: { "x-nextjs-action-not-found": "1" },
      contentType: "text/plain",
      body: "Server action not found.",
    });
  });
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", (route) => {
    // The second document must request a fresh challenge and wait for its own result.
    const first = ++counts.scripts === 1;
    return route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(host, options) {
          if (${first}) options.callback("fixture-first");
          else {
            options["before-interactive-callback"]();
            window.addEventListener("fixture-verified", () => options.callback("fixture-new"), { once: true });
          }
          return "fixture";
        },
        remove() {}
      };`,
    });
  });
  await page.goto("/?grade=middle");
  await expect(page.getByRole("button", { name: "스타일 꾸미기", exact: true })).toBeEnabled();
  test.skip(fault !== 404 && !(await page.locator(".fp-verification").count()), "보안 위젯이 설정된 로컬 앱에서 실행");
  return counts;
}

test("배포 전 입장 화면은 한 번만 갱신하고 코디와 학습 선택을 복원한 뒤 보안을 다시 확인한다", async ({ page, baseURL }) => {
  const counts = await openEntryFixture(page, baseURL, 409);
  const status = page.locator(".fp-verification").getByRole("status");
  const nickname = page.getByLabel(/닉네임/);
  const start = page.getByRole("button", { name: "핀플레이 시작하기" });
  const open = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
  const dialog = page.getByRole("dialog");
  const face = dialog.getByRole("radio", { name: "하트형", exact: true });
  const items = dialog.getByRole("tab", { name: "의상 · 아이템" });
  const outfit = dialog.getByRole("button", { name: "레드 후디" });
  await page.getByRole("group", { name: "교육 대상을 선택해 주세요" }).getByText("성인", { exact: true }).tap();
  await page.getByRole("radio", { name: /돈 불리기/ }).tap();
  await open.tap();
  await face.tap();
  await items.tap();
  await outfit.tap();
  await dialog.getByRole("button", { name: "스타일 적용하기" }).tap();
  await nickname.fill("다시꾸미기");
  await expect(status).toContainText("보안 확인 완료");
  await start.tap();

  await expect(page.getByText(/최신 버전/)).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL("/?grade=middle");
  await expect(nickname).toHaveValue("다시꾸미기");
  await expect(page.locator("output")).toHaveText(/성인.*돈 불리기/);
  await expect(status).toContainText("사람인지 확인하십시오");
  await expect(start).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-verified")));
  await expect(start).toBeEnabled();
  await open.tap();
  await expect(face).toBeChecked();
  await items.tap();
  await expect(outfit).toHaveAttribute("aria-pressed", "true");
  expect(counts).toEqual({ documents: 2, actions: 1, scripts: 2 });
});

test("수업 코드 확인 도중 버전이 바뀌면 직접 입력한 코드를 복원하고 자동 제출하지 않는다", async ({ page, baseURL }) => {
  const counts = await openEntryFixture(page, baseURL, 404);
  await page.getByRole("button", { name: "수업 참여" }).tap();
  const code = page.getByPlaceholder("수업 코드 입력");
  const check = page.getByRole("button", { name: "수업 확인하기" });
  await code.fill("COURSE42");
  await check.tap();
  await expect(page.getByText(/최신 버전/)).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL("/?grade=middle");
  await expect(code).toHaveValue("COURSE42");
  await expect(check).toBeEnabled();
  expect(counts).toEqual({ documents: 2, actions: 1, scripts: 0 });
});

test("입장 요청의 네트워크 오류는 자동 갱신 없이 입력을 유지하고 복구 버튼을 보여 준다", async ({ page, baseURL }) => {
  const counts = await openEntryFixture(page, baseURL, "network");
  const nickname = page.getByLabel(/닉네임/);
  await nickname.fill("연결확인");
  await page.getByRole("button", { name: "핀플레이 시작하기" }).tap();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "입장 화면 다시 불러오기" })).toBeVisible();
  await expect(nickname).toHaveValue("연결확인");
  expect(counts.documents).toBe(1);
  expect(counts.actions).toBe(1);
});
