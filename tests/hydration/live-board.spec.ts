import { expect, test } from "@playwright/test";

test.use({ timezoneId: "Asia/Seoul" });

test("강사 현황판의 갱신 시각은 초기화 후 기기 현지 시각으로 표시한다", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.clock.setFixedTime(new Date("2026-05-12T01:23:45Z"));
  const response = await page.goto("/live");
  const timestamp = page.getByText(/최근 갱신/);
  // Chrome and WebKit use different separators for ko-KR time.
  await expect(timestamp).toContainText(/10\D+23\D+45/);
  expect(errors).toEqual([]);
  expect(await response!.text()).toContain("--:--:--");
  await page.getByRole("button", { name: "갱신 일시정지" }).click();
  await page.clock.setFixedTime(new Date("2026-05-12T01:24:58Z"));
  await expect(timestamp).toContainText(/10\D+23\D+45/);
  await page.getByRole("button", { name: "새로고침" }).click();
  await expect(timestamp).toContainText(/10\D+24\D+58/);
  expect(errors).toEqual([]);
});
