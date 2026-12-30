import { codeButton, codeDialog, expect, submitCode, test } from "./entry-fixture";

test.describe("핀플레이 프로그램 안내", () => {
  test("다크 모드를 사용했던 기기에서도 흰색 화면으로 수업을 준비한다", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("finplay:program-theme", "dark"));
    await page.goto("/");
    await expect(codeButton(page)).toBeEnabled();
    await expect(page.getByRole("button", { name: "테마 변경" })).toHaveCount(0);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator("header")).toHaveCSS("color", "rgb(26, 29, 35)");
    await page.getByRole("button", { name: /초등학교/ }).click();
    await expect(page.getByRole("button", { name: /초등학교/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#preview")).toContainText("10,000원");
    await expect(page.locator("#intro canvas, .fp-verification")).toHaveCount(0);
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("header")).toHaveCSS("color", "rgb(26, 29, 35)");
  });

  test("코드 확인과 옷장 사용 후에도 흰색 테마와 초점을 유지한다", async ({ page, localEntry }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await localEntry.open();
    await expect(page.locator("h1")).toBeFocused();
    await expect(page.getByRole("button", { name: "테마 변경" })).toHaveCount(0);
    await expect(page.locator("#mv-nickname")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    const customize = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
    await customize.press("Enter");
    const wardrobe = page.getByRole("dialog");
    await expect(wardrobe).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(wardrobe).toHaveCSS("color", "rgb(26, 29, 35)");
    await page.keyboard.press("Escape");
    await expect(customize).toBeFocused();
    await expect(page.getByLabel(/닉네임/)).toBeVisible();
    expect(localEntry.joins).toHaveLength(0);
  });

  test("기관별 수업과 네 장면을 미리 봐도 참가자 입장은 열리지 않는다", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /같은 돈으로 시작하면,\s*결과도 같을까요\?/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "핀플레이 프로그램", exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: /나의 보유 자산/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "교육 문의하기" }).first()).toHaveAttribute("href", /\/education-inquiry$/);
    await page.getByRole("link", { name: "플레이 예시 보기" }).click();
    const preview = page.locator("#preview");
    const audience = page.getByRole("group", { name: "대상별 수업 예시" });
    const steps = page.getByRole("group", { name: "미리보기 단계" });
    await expect(preview).toBeInViewport();
    await expect(steps.getByRole("button", { name: "OX 퀴즈" })).toHaveAttribute("aria-pressed", "true");
    await expect(audience.getByRole("button")).toHaveCount(4);
    const groups = ["청년센터·대학", "기업·공공기관", "중·고등학교", "초등학교"] as const;
    for (const group of [1, 2, 3, 0] as const) {
      const name = groups[group];
      const option = audience.getByRole("button", { name: new RegExp(name) });
      await option.click();
      await expect(option).toHaveAttribute("aria-pressed", "true");
      await expect(preview).toContainText(name + " 수업 예시");
      await expect(steps.getByRole("button", { name: "캐릭터" })).toHaveAttribute("aria-pressed", "true");
      const files = ["avatar", group < 2 ? "yeouido" : "campus", `bank-${group}`, `report-${group}`];
      for (const [index, title] of ["캐릭터", "OX 퀴즈", "은행", "리포트"].entries()) {
        const step = steps.getByRole("button", { name: title, exact: true });
        await step.click();
        await expect(step).toHaveAttribute("aria-pressed", "true");
        await expect(preview.locator("[data-step]")).toHaveAttribute("data-step", String(index));
        const clip = preview.locator("video");
        await expect(clip).toHaveAttribute("src", `/program/preview/${files[index]}.mp4?v=3`);
        await expect(clip).toHaveAttribute("poster", `/program/preview/${files[index]}.webp?v=3`);
      }
    }
    await page.getByRole("button", { name: "이전 장면" }).click();
    await expect(steps.getByRole("button", { name: "은행" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "다음 장면" }).click();
    await expect(steps.getByRole("button", { name: "리포트" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel(/닉네임/)).toHaveCount(0);
    await expect(page.locator(".fp-verification")).toHaveCount(0);
    await expect(page.getByText(/자유 체험/)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("OX 미리보기에서 두 맵을 전환하고 보상 표시, 일시 정지, 화면 밖 정지를 확인한다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/#preview");
    const preview = page.locator("#preview");
    const clip = preview.locator("video");
    const paused = () => clip.evaluate((el) => el.paused);
    await expect(clip).toHaveAttribute("src", /yeouido\.mp4\?v=3$/);
    await expect.poll(() => clip.evaluate((el) => el.currentTime > 0 && el.loop && el.muted && el.playsInline)).toBe(true);
    await clip.evaluate((el) => { el.currentTime = 8.6; });
    await expect(preview.getByText("보상 획득")).toBeVisible();
    // Continue through the native loop, including a paused rewind on WebKit.
    await expect.poll(
      () => clip.evaluate((el) => !el.paused && el.currentTime > 0.1 && el.currentTime < 4),
      { timeout: 9_000 },
    ).toBe(true);
    await preview.getByRole("button", { name: "영상 일시정지" }).click();
    await expect.poll(paused).toBe(true);
    await clip.evaluate((el) => {
      el.currentTime = 0;
      return new Promise<void>((resolve) => el.addEventListener("seeked", () => resolve(), { once: true }));
    });
    await expect(clip).toHaveJSProperty("paused", true);
    await preview.getByRole("button", { name: "핀플레이 캠퍼스" }).click();
    await expect(clip).toHaveAttribute("src", /campus\.mp4\?v=3$/);
    await expect.poll(paused).toBe(true);
    await preview.getByRole("button", { name: "영상 재생" }).click();
    await expect.poll(() => clip.evaluate((el) => el.currentTime > 0)).toBe(true);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(paused).toBe(true);
    await preview.scrollIntoViewIfNeeded();
    await expect.poll(paused).toBe(false);
  });

  test("은행과 리포트는 선택한 영상만 재생하고 탭 전환 후에도 일시정지를 유지한다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const requests = new Set<string>();
    page.on("request", (request) => {
      const name = new URL(request.url()).pathname.split("/").pop() ?? "";
      if (/^(bank|report)-\d+\./.test(name)) requests.add(name);
    });
    await page.goto("/#preview");
    const preview = page.locator("#preview");
    const clip = preview.locator("video");
    const playing = () => clip.evaluate((v) => !v.paused && v.currentTime > 0 && v.loop && v.muted && v.playsInline);
    await expect.poll(() => [...requests].sort()).toEqual(["bank-0.webp", "report-0.webp"]);
    await preview.getByRole("button", { name: "은행", exact: true }).click();
    await expect.poll(playing).toBe(true);
    // Native WebKit media requests can bypass Playwright's request events.
    expect(await clip.evaluate((v) => v.currentSrc)).toMatch(/\/bank-0\.mp4\?v=3$/);
    expect(requests.has("report-0.mp4")).toBe(false);
    await preview.getByRole("button", { name: "영상 일시정지" }).click();
    await preview.getByRole("button", { name: "리포트", exact: true }).click();
    await expect(clip).toHaveAttribute("poster", /report-0\.webp\?v=3$/);
    await expect(clip).toHaveJSProperty("paused", true);
    await preview.getByRole("button", { name: "영상 재생" }).click();
    await expect.poll(playing).toBe(true);
    expect(await clip.evaluate((v) => v.currentSrc)).toMatch(/\/report-0\.mp4\?v=3$/);
  });

  test("데이터 절약 시 다른 탭의 포스터를 미리 받지 않고 재생 실패 시 해당 장면을 보여 준다", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const posters: string[] = [];
    page.on("request", (request) => {
      if (/\/(bank|report)-\d+\.webp\?v=3$/.test(request.url())) posters.push(request.url());
    });
    await page.goto("/#preview");
    const preview = page.locator("#preview");
    await expect(preview.getByRole("button", { name: "영상 일시정지" })).toBeVisible();
    expect(posters).toHaveLength(0);
    await preview.getByRole("button", { name: "리포트", exact: true }).click();
    const clip = preview.locator("video");
    await expect(clip).toHaveAttribute("src", /report-0\.mp4\?v=3$/);
    await clip.evaluate((video) => {
      // Feed invalid video bytes to the browser's own media decoder.
      video.src = "data:video/mp4;base64,AAAA";
      video.load();
    });
    const still = preview.locator("[data-step] img");
    await expect(still).toHaveAttribute("src", /report-0\.webp\?v=3$/);
    await expect.poll(() => still.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(preview.getByRole("button", { name: "영상 재생" })).toHaveCount(0);
  });

  test("동작 줄이기 설정에서는 직접 재생하기 전까지 포스터를 보여 준다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#preview");
    const preview = page.locator("#preview");
    await preview.getByRole("button", { name: "캐릭터", exact: true }).click();
    const clip = preview.locator("video");
    await expect(clip).toHaveAttribute("poster", /avatar\.webp\?v=3$/);
    await expect(clip).toHaveJSProperty("paused", true);
    await preview.getByRole("button", { name: "영상 재생" }).click();
    await expect.poll(() => clip.evaluate((el) => el.currentTime > 0)).toBe(true);
    await expect(page.locator(".fp-verification, #mv-nickname")).toHaveCount(0);
  });

  test("옛 체험 링크로 접근해도 수업 코드를 확인하기 전에는 입장할 수 없다", async ({ page }) => {
    await page.goto("/?grade=middle&class=OPEN");
    await expect(page.getByText(/자유 체험/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "스타일 꾸미기" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "핀플레이 시작하기" })).toHaveCount(0);
    await expect(page.getByLabel(/닉네임/)).toHaveCount(0);
    await codeButton(page).click();
    const dialog = codeDialog(page);
    const code = dialog.getByLabel("수업 코드", { exact: true });
    await expect(code).toBeFocused();
    await expect(code).toHaveValue("");
    await expect(dialog.getByRole("button", { name: "수업 확인하기" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(codeButton(page)).toBeFocused();
  });

  test("잘못된 코드는 다시 입력하며 계정 수업에는 닉네임 입장을 제공하지 않는다", async ({ page, localEntry }) => {
    await page.goto("/");
    await codeButton(page).click();
    await submitCode(page, "INVALID42");
    await expect(codeDialog(page).getByRole("alert")).toBeVisible();
    await expect(page.getByLabel(/닉네임/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "스타일 꾸미기" })).toHaveCount(0);
    await submitCode(page, "ACCOUNT42");
    await expect(codeDialog(page)).toHaveCount(0);
    await expect(page.getByLabel(/아이디/)).toBeVisible();
    await expect(page.getByLabel(/비밀번호/)).toBeVisible();
    await expect(page.getByLabel(/닉네임/)).toHaveCount(0);
    await expect(page.locator(".fp-verification")).toHaveCount(0);
    expect(localEntry.codes).toEqual(["INVALID42", "ACCOUNT42"]);
    expect(localEntry.joins).toHaveLength(0);
  });

  test.describe("고해상도 모바일", () => {
    test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3, viewport: { width: 390, height: 844 } });

    test("좁은 화면에서도 미리보기와 입장 창을 가로 스크롤 없이 사용한다", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("link", { name: "플레이 예시 보기" }).tap();
      for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
        await page.setViewportSize({ width, height });
        const steps = page.getByRole("group", { name: "미리보기 단계" });
        await steps.getByRole("button", { name: "OX 퀴즈" }).tap();
        await page.getByRole("button", { name: "핀플레이 캠퍼스" }).tap();
        await expect(page.locator("#preview video")).toBeInViewport({ ratio: 0.8 });
        await steps.getByRole("button", { name: "은행" }).tap();
        await expect(steps.getByRole("button", { name: "은행" })).toHaveAttribute("aria-pressed", "true");
        await expect(page.locator("#preview video")).toBeInViewport({ ratio: 0.99 });
        await expect(page.locator("#preview button[aria-label^='영상']")).toBeInViewport({ ratio: 0.99 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await codeButton(page).tap();
        const dialog = codeDialog(page);
        await expect(dialog.getByLabel("수업 코드", { exact: true })).toBeVisible();
        expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
      }
    });

    test("수업을 바꾸면 보안 확인란을 제거하고 작은 세로·가로 화면에도 확인란이 맞는다", async ({
      page, localEntry,
    }) => {
      await localEntry.open();
      const panel = page.locator(".fp-verification");
      test.skip(
        (await panel.count()) === 0,
        "보안 위젯이 설정된 환경에서 실행",
      );
      const status = panel.getByRole("status");
      const script = page.locator('script[src^="https://challenges.cloudflare.com/turnstile/"]');
      const nickname = page.getByLabel(/닉네임/);
      const start = page.getByRole("button", { name: "핀플레이 시작하기" });
      await expect(status).toContainText("닉네임을 입력하면");
      await nickname.fill("  ");
      await expect(script).toHaveCount(0);
      await expect(start).toBeDisabled();
      await nickname.fill("FinTester");
      await expect(script).toHaveCount(1);
      await expect(status).not.toContainText("닉네임을 입력하면");
      for (const [width, height] of [
        [390, 844],
        [844, 390],
        [320, 680],
      ] as const) {
        await page.setViewportSize({ width, height });
        await panel.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            panel.evaluate((el) => {
              const bounds = el.getBoundingClientRect();
              return (
                el.scrollWidth <= el.clientWidth &&
                bounds.left >= 0 &&
                bounds.right <= innerWidth
              );
            }),
          )
          .toBe(true);
      }
      await nickname.clear();
      await expect(status).toContainText("닉네임을 입력하면");
      await expect(start).toBeDisabled();
      await expect(panel.locator(":scope > div > *")).toHaveCount(0);
      await nickname.fill("FinTester");
      await expect(start).toBeEnabled();
      await page.getByRole("button", { name: "코드 변경" }).tap();
      await submitCode(page, "ACCOUNT42");
      await expect(page.getByLabel(/아이디/)).toBeVisible();
      await expect(panel).toHaveCount(0);
      await expect(nickname).toHaveCount(0);
    });
  });
});
