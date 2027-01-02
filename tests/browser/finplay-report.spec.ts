import { expect, test } from "@playwright/test";

const path = "/tests/browser/index.html?final-report";
const report = { classStatus: "ended", profileId: "me", cash: 3088000, nickname: "한결", virtualDay: 2 };
const retry = "리포트 다시 불러오기";

test("종료 리포트 조회가 세 번 실패하면 자동 요청을 멈추고 직접 다시 읽는다", async ({ page }) => {
  await page.clock.install();
  const methods: string[] = [];
  await page.route("**/fixture/**", route => {
    methods.push(route.request().method());
    if (methods.length <= 3) return route.abort("connectionreset");
    return route.fulfill({ json: report });
  });
  await page.goto(path);
  const button = page.getByRole("button", { name: retry });
  await expect(button).toBeVisible({ timeout: 6000 });
  await page.clock.fastForward(30_000);
  expect(methods).toEqual(["GET", "GET", "GET"]);
  await button.click();
  await expect(page.getByRole("heading", { name: "나의 금융 리포트" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("최종 잔액 me 3088000원");
  await expect(button).toHaveCount(0);
  await page.clock.fastForward(30_000);
  expect(methods).toEqual(["GET", "GET", "GET", "GET"]);
});

test("연결이 돌아오면 자동 재조회로 본인의 종료 리포트를 표시한다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  let reads = 0;
  await page.route("**/fixture/report", route => ++reads === 1
    ? route.abort("connectionreset") : route.fulfill({ json: report }));
  await page.goto(path);
  await expect(page.getByRole("main")).toContainText("최종 잔액 me 3088000원");
  expect(reads).toBe(2);
  await expect(page.getByRole("button", { name: retry })).toHaveCount(0);
});

for (const invalid of [{ classStatus: "active" }, { profileId: "other" }]) {
  test(`다른 참여자나 진행 중인 수업의 잔액을 공개하지 않는다 ${JSON.stringify(invalid)}`, async ({ page }) => {
    let reads = 0;
    await page.route("**/fixture/report", route => {
      reads++;
      return route.fulfill({ json: { ...report, ...invalid } });
    });
    await page.goto(path);
    await expect(page.getByRole("button", { name: retry })).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("최종 잔액");
    expect(reads).toBe(1);
  });
}
