import { test, expect } from "@playwright/test";

for (const day of [1, 4, 9]) {
  test(`event Day ${day} explains teacher-led progression without a clock promise`, async ({
    page,
  }) => {
    await page.goto(`/tests/events/index.html?view=guidance&day=${day}`);
    await expect(
      page.getByRole("heading", { name: "오늘의 미션" }),
    ).toBeVisible();
    await expect(page.getByRole("listitem").last()).toContainText(
      "선생님이 다음 Day로 진행하면",
    );
    await expect(page.getByText("가상 시장에서 판단을 연습해요")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("내일 오전 9시");
    await expect(page.locator("main")).not.toContainText("실제 투자와 동일한");
    await expect(page.locator("main")).not.toContainText("유망한 주식");
  });
}

test("event final Day offers reflection instead of new trades", async ({
  page,
}) => {
  await page.goto("/tests/events/index.html?view=guidance&day=10");
  await expect(
    page.getByRole("heading", { name: "오늘은 선택을 돌아보는 날" }),
  ).toBeVisible();
  await expect(page.getByText("거래를 마치고 선택을 돌아보세요")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("주식 더 사보기");
  await expect(page.locator("main")).not.toContainText("투자 팁!");
  await expect(page.locator("main")).not.toContainText("내일");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});

for (const day of [1, 4]) {
  test(`basic Day ${day} follows teacher-led progress`, async ({ page }) => {
    await page.goto(
      `/tests/events/index.html?view=guidance&mode=basic&day=${day}`,
    );
    await expect(
      page.getByRole("heading", { name: "오늘의 미션" }),
    ).toBeVisible();
    await expect(page.locator("main")).not.toContainText("오전 9시");
    await expect(page.locator("main")).toContainText("선생님이 다음 Day");
    if (day === 1) await expect(page.getByText("첫날입니다!")).toBeVisible();
    else await expect(page.getByText("투자 팁!")).toBeVisible();
  });
}

for (const days of [6, 10]) {
  test(`${days}일 수업 첫날 학생 안내를 읽고 접었다 다시 연다`, async ({
    page,
  }) => {
    await page.goto(
      `/tests/events/index.html?view=guidance&day=1&days=${days}`,
    );
    const guide = page
      .locator("details")
      .filter({ hasText: "처음 참여하나요?" });
    const example = guide.getByText("은행이 대출 심사를 강화한다", {
      exact: false,
    });
    await expect(example).toBeVisible();
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: "이유를 저장해도 주식 주문은 나가지 않아요" }),
    ).toBeVisible();
    await guide.locator("summary").click();
    await expect(example).toBeHidden();
    await guide.locator("summary").click();
    await expect(example).toBeVisible();
  });

  test(`${days}일 수업 시작 전 강사에게 수업 목록과 시작 경로를 보여준다`, async ({
    page,
  }) => {
    await page.goto(
      `/tests/events/index.html?view=manage&day=1&status=setting&days=${days}`,
    );
    await expect(
      page.getByRole("button", { name: "Day +1 · 용돈 지급" }),
    ).toBeDisabled();
    const status = page.locator(".event-callout[role=status]");
    await expect(status).toContainText("Day 1 · 시작 전");
    await expect(status).toContainText("수업 관리 → 진행 시작");
    await expect(
      status.getByRole("link", { name: "수업 목록" }),
    ).toHaveAttribute("href", "/protected/classes");
    const guide = page
      .locator("details")
      .filter({ hasText: "처음 사용하는 강사" });
    await expect(
      guide.getByText(`마지막 날(Day ${days})`, { exact: false }),
    ).toBeVisible();
  });

  test(`${days}일 수업 마지막 날 강사에게 회고와 종료 경로를 보여준다`, async ({
    page,
  }) => {
    await page.goto(
      `/tests/events/index.html?view=manage&day=${days}&days=${days}`,
    );
    await expect(
      page.getByRole("button", { name: "Day +1 · 용돈 지급" }),
    ).toBeDisabled();
    const status = page.locator(".event-callout[role=status]");
    await expect(status).toContainText(`Day ${days} · 최종 회고`);
    await expect(status).toContainText("선택과 결과 돌아보기");
    await expect(status).toContainText("회고를 마친 뒤");
    await expect(status).toContainText("수업 관리 → 수업 종료");
    await expect(
      status.getByRole("link", { name: "수업 목록" }),
    ).toHaveAttribute("href", "/protected/classes");
    await expect(status).not.toContainText("Day +1");
  });
}

for (const days of [1, 5, 10]) {
  test(
    "basic final day " + days + " has no next-day mission",
    async ({ page }) => {
      await page.goto(
        "/tests/events/index.html?view=guidance&mode=basic&day=" +
          days +
          "&total=" +
          days,
      );
      await expect(page.getByText("마지막 Day에요!")).toBeVisible();
      await expect(page.getByText("최종 투자 결과")).toBeVisible();
      await expect(page.locator("main")).not.toContainText(
        /내일|오늘의 미션|투자 팁!|주식 더 사보기/,
      );
    },
  );
}

for (const action of ["제출하고 랭킹 보기", "건너뛰기"]) {
  test(
    "end opens survey without reload and ranks on " + action,
    async ({ page }) => {
      await page.goto("/tests/events/index.html?view=completion");
      await page.getByRole("button", { name: "랭킹 확인하기" }).click();
      await expect(page).toHaveURL(/\/ranking$/);
      await expect(page.getByText("게임 만족도", { exact: false })).toBeVisible(
        { timeout: 2000 },
      );
      if (action.startsWith("제출"))
        await page.getByRole("button", { name: "8점", exact: true }).click();
      await page.getByRole("button", { name: action }).click();
      await expect(page).toHaveURL(/\/ranking$/);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.goto("/tests/events/index.html?view=completion");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    },
  );
}
