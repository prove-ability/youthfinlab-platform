import { expect, test } from "@playwright/test";

test.describe("핀플레이 참여 코스", () => {
  test("수업 링크로 선택한 코스를 유지하고 방향키로 주제와 조건을 함께 바꾼다", async ({
    page,
  }) => {
    await page.goto("/?grade=middle");
    const group = page.getByRole("group", { name: "어떤 주제로 시작할까요?" });
    const radios = group.getByRole("radio");
    const summary = group.locator("output");
    await expect(radios).toHaveCount(3);
    await expect(
      group.getByRole("radio", { name: /돈 모으기.*저축과 투자/ }),
    ).toBeChecked();
    await expect(summary).toHaveText(
      /시작 자금\s*30만 원\s*저축 이자\s*복리 6%/,
    );
    await radios.nth(1).press("ArrowRight");
    await expect(
      group.getByRole("radio", { name: /돈 지키기.*신용과 위험 관리/ }),
    ).toBeChecked();
    await expect(summary).toHaveText(/50만 원.*복리 8%/);
    await page.getByRole("button", { name: "참여자 계정 로그인" }).click();
    await expect(group.getByText(/처음 입장할 때만/)).toBeVisible();
    await expect(radios.nth(2)).toBeChecked();
    await page.getByRole("button", { name: "바로 입장하기" }).click();
    await group.getByText(/한정된 예산 안에서/).click();
    await expect(
      group.getByRole("radio", { name: /돈 쓰기.*소비와 예산 관리/ }),
    ).toBeChecked();
    await expect(summary).toHaveText(/10만 원.*단리 5%/);
    await expect(group).not.toContainText(/스타터|스탠다드|마스터|시드/);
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
      await page.getByRole("button", { name: "참여자 계정 로그인" }).click();
      await expect(script).toHaveCount(0);
      await page.getByRole("button", { name: "바로 입장하기" }).click();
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
      await page.getByRole("button", { name: "참여자 계정 로그인" }).click();
      await expect(panel).toHaveCount(0);
      await page.getByRole("button", { name: "바로 입장하기" }).click();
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
        name: "어떤 주제로 시작할까요?",
      });
      await expect(
        group.getByRole("radio", { name: /돈 지키기/ }),
      ).toBeChecked();
      for (const width of [320, 390, 430]) {
        await page.setViewportSize({ width, height: 844 });
        for (const topic of ["돈 모으기", "돈 지키기", "돈 쓰기"]) {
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
