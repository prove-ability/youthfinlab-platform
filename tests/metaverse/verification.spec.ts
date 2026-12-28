import { expect, test } from "@playwright/test";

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
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `let calls = 0;
        window.turnstile = {
          render(host, options) {
            const box = document.createElement("div");
            box.style.width = options.size === "compact" ? "150px" : "300px";
            host.append(box);
            if (++calls === 1) options["error-callback"]();
            else if (calls === 2) options["before-interactive-callback"]();
            return "test";
          },
          remove() { document.querySelector(".fp-verification > div").replaceChildren(); }
        };`,
    }),
  );
  await page.goto("/");
  const panel = page.locator(".fp-verification");
  test.skip((await panel.count()) === 0, "보안 확인이 설정된 로컬 앱에서 실행");
  const nickname = page.getByLabel(/닉네임/);
  await nickname.fill("확인테스트");
  const start = page.getByRole("button", { name: "핀플레이 시작하기" });
  const retry = panel.getByRole("button", { name: "확인란 다시 불러오기" });
  await expect(panel.getByRole("status")).toContainText("보안 확인에 실패");
  await expect(start).toBeDisabled();
  await retry.tap();
  const hint = panel.getByRole("status");
  await expect(hint).toContainText("사람인지 확인하십시오");
  await expect(hint).toBeVisible();
  await expect(nickname).toHaveValue("확인테스트");
  await expect(start).toBeDisabled();
  await expect(panel.locator(":scope > div > *")).toHaveCount(1);
  await expect(retry).toBeVisible();
  await retry.tap();
  await expect(hint).toContainText("오래 걸리고 있습니다", { timeout: 16_000 });
  await expect(retry).toBeVisible();
  await expect(start).toBeDisabled();
});
