import { codeButton, codeDialog, expect, submitCode, test } from "./entry-fixture";

test.describe("핀플레이 프로그램 안내", () => {
  test("홈페이지 테마를 전환해도 선택한 수업 예시를 유지한다", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.goto("/");
    const title = page.locator("#intro h1");
    const toggle = page.getByRole("button", { name: "테마 변경" });
    const themeColor = () => title.evaluate((el) => getComputedStyle(el).color);
    const supported = await page.evaluate(() => CSS.supports("color", "light-dark(black, white)"));
    if (!supported) {
      await expect(toggle).toBeHidden();
      await expect(title).toBeVisible();
      return;
    }
    const light = await themeColor();
    await page.getByRole("button", { name: /초등학교/ }).click();
    await toggle.click();
    await expect.poll(themeColor).not.toEqual(light);
    await expect(page.getByRole("button", { name: /초등학교/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#preview")).toContainText("10,000원");
    await page.reload();
    await expect.poll(themeColor).not.toEqual(light);
    await toggle.click();
    await expect.poll(themeColor).toEqual(light);
    await expect(page.locator("#intro canvas, .fp-verification")).toHaveCount(0);
  });

  test("코드 확인과 옷장 사용 후에도 첫 화면의 테마와 초점을 유지한다", async ({ page, localEntry }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    test.skip(!(await page.evaluate(() => CSS.supports("color", "light-dark(black, white)"))));
    const toggle = page.getByRole("button", { name: "테마 변경" });
    const palette = (target: string) =>
      page.locator(target).evaluate((el) => {
        const { color, backgroundColor, colorScheme } = getComputedStyle(el);
        return [color, backgroundColor, colorScheme];
      });
    const root = "header >> ..";
    const light = await palette(root);
    await toggle.click();
    await expect.poll(() => palette(root)).not.toEqual(light);
    const dark = await palette(root);
    await codeButton(page).click();
    await submitCode(page, "COURSE42");
    await expect(page.locator("h1")).toBeFocused();
    await expect(toggle).toBeVisible();
    expect(await palette(root)).toEqual(dark);
    const customize = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
    await customize.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await palette("dialog")).toEqual(dark);
    await page.keyboard.press("Escape");
    await expect(customize).toBeFocused();
    await toggle.click();
    await expect.poll(() => palette(root)).toEqual(light);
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
    for (const name of ["기업·공공기관", "중·고등학교", "초등학교", "청년센터·대학"]) {
      const option = audience.getByRole("button", { name: new RegExp(name) });
      await option.click();
      await expect(option).toHaveAttribute("aria-pressed", "true");
      await expect(preview).toContainText(name + " 수업 예시");
      await expect(steps.getByRole("button", { name: "캐릭터" })).toHaveAttribute("aria-pressed", "true");
      for (const [index, title] of ["캐릭터", "OX 퀴즈", "은행", "리포트"].entries()) {
        const step = steps.getByRole("button", { name: title, exact: true });
        await step.click();
        await expect(step).toHaveAttribute("aria-pressed", "true");
        await expect(preview.locator("[data-step]")).toHaveAttribute("data-step", String(index));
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
        await steps.getByRole("button", { name: "은행" }).tap();
        await expect(steps.getByRole("button", { name: "은행" })).toHaveAttribute("aria-pressed", "true");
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
