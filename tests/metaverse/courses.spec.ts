import { expect, test } from "@playwright/test";

test.describe("핀플레이 참여 코스", () => {
  test("성인 통합 체험이 기본이며 대상과 주제는 독립적으로 바뀐다", async ({ page }) => {
    await page.goto("/");
    const audience = page.getByRole("group", { name: "교육 대상을 선택해 주세요" });
    const topics = page.getByRole("group", { name: "어떤 금융 주제를 경험할까요?" });
    const summary = page.locator("output");
    await expect(audience.getByRole("radio")).toHaveCount(3);
    await expect(audience.getByRole("radio").first()).toBeChecked();
    await expect(topics.getByRole("radio")).toHaveCount(5);
    await expect(topics.getByRole("radio", { name: "전체 주제 통합 체험" })).toBeChecked();
    await expect(summary).toHaveText(/성인.*3,000,000원/);
    await topics.getByRole("radio", { name: /돈 모으기.*재무 목표/ }).check();
    await topics.getByRole("radio", { name: /돈 모으기/ }).press("ArrowRight");
    await expect(topics.getByRole("radio", { name: /돈 불리기.*포트폴리오/ })).toBeChecked();
    await audience.getByRole("radio", { name: "성인" }).press("ArrowRight");
    await expect(topics.getByRole("radio", { name: /돈 불리기.*모의투자/ })).toBeChecked();
    await expect(summary).toHaveText(/중·고등.*돈 불리기.*300,000원/);
    await audience.getByText("초등", { exact: true }).click();
    await expect(topics.getByRole("radio", { name: /돈 불리기.*기업과 투자/ })).toBeChecked();
    await expect(summary).toHaveText(/초등.*돈 불리기.*100,000원/);
    await page.getByRole("button", { name: "수업 참여" }).click();
    await expect(topics).toHaveCount(0);
    await expect(page.getByRole("button", { name: "수업 확인하기" })).toBeDisabled();
    await page.getByRole("button", { name: "자유 체험" }).click();
    await expect(summary).toHaveText(/초등.*돈 불리기.*100,000원/);
  });

  test("기존 수업 링크의 주제를 복원한다", async ({ page }) => {
    await page.goto("/?grade=middle");
    await expect(page.getByRole("radio", { name: /돈 모으기/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: "중·고등" })).toBeChecked();
  });

  test.describe("고해상도 모바일", () => {
    test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3 });

    test("보안 확인란은 세로와 가로에서 입장 폼 너비에 맞고 계정 로그인에서는 제거된다", async ({
      page,
    }) => {
      await page.goto("/");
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
      await page.getByRole("button", { name: "수업 참여" }).click();
      await expect(script).toHaveCount(0);
      await page.getByRole("button", { name: "자유 체험" }).click();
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
      await page.getByRole("button", { name: "수업 참여" }).click();
      await expect(panel).toHaveCount(0);
      await page.getByRole("button", { name: "자유 체험" }).click();
      await expect(panel).toHaveCount(1);
      await expect(nickname).toHaveValue("FinTester");
      await expect(script).toHaveCount(1);
      await nickname.clear();
      await expect(status).toContainText("닉네임을 입력하면");
      await expect(start).toBeDisabled();
      await expect(panel.locator(":scope > div > *")).toHaveCount(0);
    });

    test("좁은 화면에서도 카드 전체를 눌러 선택할 수 있다", async ({
      page,
    }) => {
      await page.goto("/?grade=high");
      const group = page.getByRole("group", {
        name: "어떤 금융 주제를 경험할까요?",
      });
      await expect(
        group.getByRole("radio", { name: /돈 지키기/ }),
      ).toBeChecked();
      for (const width of [320, 390, 430]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(page.getByRole("button", { name: "수업 참여" })).toBeInViewport();
        await expect(page.getByRole("radio", { name: /돈 쓰기/ })).toBeInViewport();
        for (const topic of ["돈 모으기", "돈 불리기", "돈 지키기", "돈 쓰기"]) {
          await group.getByText(topic, { exact: true }).tap();
          await expect(
            group.getByRole("radio", { name: new RegExp(topic) }),
          ).toBeChecked();
        }
        const fits = await group.evaluate((el) =>
          [el, ...el.querySelectorAll("label, output")].every(
            (node) =>
              node.scrollWidth <= node.clientWidth &&
              node.getBoundingClientRect().right <= innerWidth,
          ),
        );
        expect(fits).toBe(true);
      }
    });
  });
});
