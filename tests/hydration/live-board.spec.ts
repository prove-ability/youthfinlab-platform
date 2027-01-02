import { expect, test, type Page } from "@playwright/test";

test.use({ timezoneId: "Asia/Seoul" });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

async function expireAction(page: Page, action: "status" | "prepare") {
  let requests = 0;
  await page.route("**/live", async route => {
    const req = route.request();
    if (!req.headers()["next-action"] || !req.postData()?.includes(JSON.stringify(action))) {
      return route.continue();
    }
    requests++;
    if (requests === 1) {
      await route.fulfill({
        status: 409, headers: { "x-nextjs-action-not-found": "1" }, contentType: "text/plain",
        body: "Server action not found",
      });
      return;
    }
    await route.continue();
  });
  return () => requests;
}

test("배포 전 현황판에서 상태 조회가 만료되면 새로고침으로 수업에 복귀한다", async ({ page }) => {
  const requests = await expireAction(page, "status");
  await page.goto("/live");
  await expect(page.getByRole("alert").filter({ hasText: "현황판이 업데이트" })).toBeVisible();
  await expect(page.getByRole("button", { name: "상태 다시 확인" })).toHaveCount(0);
  await page.getByRole("button", { name: "현황판 새로고침" }).click();
  await expect(page.getByRole("button", { name: "OX 광장에 모으기" })).toBeEnabled();
  await expect(page.getByText("접속 중 0명")).toBeVisible();
  expect(requests()).toBe(2);
});

for (const source of ["강사 화면", "수업 서버"]) {
  test(`마감 때 ${source} 상태 조회가 한 번 끊겨도 문항을 유지하며 정답률을 다시 가져온다`, async ({ page }) => {
    let requests = 0;
    await page.route("**/live", async route => {
      const req = route.request();
      if (!req.headers()["next-action"] || !req.postData()?.includes('"status"')) return route.continue();
      requests++;
      if (requests === 2 && source === "강사 화면") {
        return route.fulfill({ status: 503, contentType: "text/plain", body: "Unavailable" });
      }
      const phase = requests === 1 ? "playing" : requests === 2 ? "unavailable" : "result";
      await route.continue({
        headers: { ...req.headers(), "x-test-ox-phase": phase },
      });
    });
    await page.goto("/live");
    const panel = page.getByRole("region", { name: "함께 푸는 OX" });
    await expect(panel).toContainText("현재 선택 93 / 100명");
    await expect(panel).toContainText("32.3%", { timeout: 4_000 });
    await expect(panel).toContainText("이 문항의 정답은 X입니다.");
    await expect(panel).toContainText("미선택 7명");
    await expect(panel.getByRole("alert")).toHaveCount(0);
    expect(requests).toBe(3);
  });
}

test("상태 조회가 계속 끊기면 한 번만 재시도하고 강사에게 알린다", async ({ page }) => {
  let requests = 0;
  await page.route("**/live", async route => {
    const req = route.request();
    if (!req.headers()["next-action"] || !req.postData()?.includes('"status"')) return route.continue();
    requests++;
    await route.fulfill({ status: 503, contentType: "text/plain", body: "Unavailable" });
  });
  await page.goto("/live");
  await expect(page.getByRole("button", { name: "상태 다시 확인" })).toBeEnabled();
  expect(requests).toBe(2);
});

test("소집 응답이 끊기면 수동으로 상태만 확인하고 소집을 재전송하지 않는다", async ({ page }) => {
  let commands = 0;
  await page.route("**/live", async route => {
    const req = route.request();
    if (!req.headers()["next-action"] || !req.postData()?.includes('"prepare"')) return route.continue();
    commands++;
    await route.fulfill({ status: 503, contentType: "text/plain", body: "Unavailable" });
  });
  await page.goto("/live");
  await page.getByRole("button", { name: "OX 광장에 모으기" }).click();
  await page.getByRole("button", { name: "상태 다시 확인" }).click();
  await expect(page.getByRole("button", { name: "상태 다시 확인" })).toHaveCount(0);
  expect(commands).toBe(1);
});

test("배포 중 만료된 소집 명령은 새로고침해도 자동으로 재전송하지 않는다", async ({ page }) => {
  const commands = await expireAction(page, "prepare");
  await page.goto("/live");
  const gather = page.getByRole("button", { name: "OX 광장에 모으기" });
  await gather.click();
  const reload = page.getByRole("button", { name: "현황판 새로고침" });
  await expect(reload).toBeVisible();
  await expect(gather).toBeDisabled();
  await reload.click();
  await expect(gather).toBeEnabled();
  expect(commands()).toBe(1);
});

test("휴대폰으로 강사 현황판에 직접 접속하거나 새로고침해도 수업 메뉴가 동작한다", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/live");
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(page.getByRole("button", { name: "OX 광장에 모으기" })).toBeVisible();
    await page.getByRole("button", { name: "Toggle Sidebar" }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link", { name: "메타버스 수업 관리" })).toBeVisible();
    await expect(menu.getByRole("button", { name: "검수 강사" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    expect(errors).toEqual([]);
  }
});

test("100명 현황판은 첫 응답에 카드 수를 제한하고 전체 집계와 명단을 유지한다", async ({ page }) => {
  const errors = collectErrors(page);
  const response = await page.goto("/live?size=100");
  const html = await response!.text();
  expect(html).toContain("600회");
  expect(html.match(/<article\b/g)).toHaveLength(6);
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(page.getByRole("button", { name: "OX 광장에 모으기" })).toBeEnabled();
    await expect(page.getByRole("article")).toHaveCount(100);
    await expect(page.getByText("600회", { exact: true })).toBeVisible();
    await expect(page.getByText("50%", { exact: true })).toBeVisible();
    await page.getByText("참여자 100", { exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByText("참여자 100", { exact: true })).toBeInViewport();
    expect(errors).toEqual([]);
  }
});

test("강사 현황판의 갱신 시각은 초기화 후 기기 현지 시각으로 표시한다", async ({ page }) => {
  const errors = collectErrors(page);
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
