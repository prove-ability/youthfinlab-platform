import { codeButton, expect, test } from "./entry-fixture";

test("전체 화면을 열고 닫아도 같은 영상과 퀴즈, 일시정지 상태를 유지한다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/#preview");
  const viewer = page.locator("#preview");
  const clip = viewer.locator("video");
  await expect.poll(() => clip.evaluate((v) => !v.paused && v.currentTime > 0.2)).toBe(true);
  await viewer.getByRole("button", { name: "영상 일시정지" }).click();
  const pausedAt = await clip.evaluate((v) => v.currentTime);
  const expand = viewer.getByRole("button", { name: "전체 화면으로 보기" });
  await expand.press("Enter");
  const modal = viewer.getByRole("dialog", { name: "플레이 미리보기 전체 화면" });
  await expect(modal).toBeVisible();
  await expect(modal.locator("video")).toHaveJSProperty("paused", true);
  expect(await clip.evaluate((v) => v.currentTime)).toBeCloseTo(pausedAt, 1);
  await expect(modal.getByText(/예금으로 대출 원금을/)).toBeVisible();
  await modal.getByRole("button", { name: "영상 재생" }).click();
  await expect.poll(() => clip.evaluate((v) => v.currentTime)).toBeGreaterThan(pausedAt);
  await modal.getByRole("button", { name: "전체 화면 닫기" }).click();
  await expect(modal).not.toBeVisible();
  await expect(expand).toBeFocused();
  await expect(clip).toHaveJSProperty("paused", false);
});

test("성인과 기관의 재무 사례가 OX 영상의 질문과 해설에 함께 반영된다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#preview");
  const preview = page.locator("#preview");
  const clip = preview.locator("video");
  await expect(preview.getByRole("button", { name: "여의도 금융지구" })).toBeVisible();
  await expect(preview.getByText(/상환 전후의 자산과 부채/)).toBeVisible();
  await page.getByRole("button", { name: /기업·공공기관/ }).click();
  await preview.getByRole("button", { name: "OX 퀴즈", exact: true }).click();
  await expect(preview.getByText(/인건비 7천만 원/)).toBeVisible();
  await expect(preview.getByText(/영업이익이 흑자여도/, { exact: false }).first()).toBeVisible();
  await preview.getByRole("button", { name: "영상 재생", exact: true }).click();
  await expect.poll(() => clip.evaluate((video) => video.currentTime > 0)).toBe(true);
  await preview.getByRole("button", { name: "영상 일시정지" }).click();
  await clip.evaluate((video) => { video.currentTime = 8.75; });
  await expect(preview.getByText(/외상 매출은 이번 달/)).toBeVisible();
});

test.describe("모바일 영상", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });

  test("기기 전체 화면을 허용하지 않아도 영상을 탭해 확대하고 가로로 볼 수 있다", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(document, "fullscreenEnabled", { value: true });
      Element.prototype.requestFullscreen = () => Promise.reject(new Error("unsupported"));
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#preview");
    const preview = page.locator("#preview");
    const clip = preview.locator("video");
    for (const title of ["은행", "리포트", "캐릭터", "OX 퀴즈"]) {
      await preview.getByRole("button", { name: title, exact: true }).tap();
      const before = await clip.boundingBox();
      await page.touchscreen.tap(before!.x + before!.width / 2, before!.y + before!.height / 2);
      const dialog = preview.getByRole("dialog");
      await expect(dialog.locator("video")).toBeVisible();
      await dialog.getByRole("button", { name: "가로로 크게 보기" }).tap();
      await expect.poll(() => clip.evaluate((v) => v.getBoundingClientRect().height)).toBeGreaterThan(600);
      await expect(clip).toBeInViewport({ ratio: 0.99 });
      await expect(clip).toHaveJSProperty("paused", true);
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
      await expect(clip).toBeInViewport();
    }
  });
});

test("배포 중 최초 앱 스크립트가 누락되면 한 번 복구하고 입력을 시작한 뒤에는 새로고침하지 않는다", async ({
  page,
  baseURL,
}) => {
  test.skip(!baseURL?.startsWith("http://127.0.0.1:") && !baseURL?.startsWith("http://localhost:"));
  let documents = 0;
  let missed = 0;
  page.on("request", (req) => {
    if (req.resourceType() === "document" && req.frame() === page.mainFrame()) documents++;
  });
  await page.route("**/_next/static/chunks/*.js*", async (route) => {
    if (documents === 1) {
      missed++;
      await route.fulfill({ status: 404, contentType: "text/plain", body: "Not found" });
    } else {
      await route.continue();
    }
  });
  await page.goto("/#preview", { waitUntil: "domcontentloaded" });
  await expect.poll(() => documents, { timeout: 10_000 }).toBe(2);
  expect(missed).toBeGreaterThan(0);
  await expect(codeButton(page)).toBeEnabled();
  await codeButton(page).click();
  const input = page.getByRole("dialog").getByLabel("수업 코드", { exact: true });
  await input.fill("KEEP42");
  await page.evaluate(() => {
    sessionStorage.removeItem("finplay:bootstrap-retry");
    const el = document.createElement("script");
    el.src = "/_next/static/chunks/temporarily-missing.js";
    document.head.append(el);
  });
  await page.waitForTimeout(1600);
  expect(documents).toBe(2);
  await expect(input).toHaveValue("KEEP42");
});
