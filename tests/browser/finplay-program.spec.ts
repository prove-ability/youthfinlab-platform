import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`정산 응답 대기 중 새로고침하면 종료된 수업을 다시 처리하지 않는다 (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    let writes = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/fixture/closure", async route => {
      if (route.request().method() === "GET") {
        return route.fulfill({ body: writes ? "ended" : "active" });
      }
      writes++;
      await pending;
      return route.abort();
    });
    page.once("dialog", dialog => dialog.accept());
    await page.goto("/tests/browser/index.html?closing");
    await page.getByText("수업 관리", { exact: true }).click();
    await page.getByRole("button", { name: "수업 종료" }).click();
    try {
      await expect.poll(() => writes).toBe(1);
      await expect(page.getByRole("button", { name: "변경중..." })).toBeDisabled();
      await page.reload();
      await expect(page.getByRole("link", { name: "결과 리포트" })).toBeVisible();
      expect(writes).toBe(1);
    } finally {
      release();
    }
  });

  for (const committed of [false, true]) {
    test(`핀플레이 종료 ${committed ? "응답" : "요청"} 유실 후 복구 (${width}px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 780 });
      let ended = false;
      let writes = 0;
      let reads = 0;
      await page.route("**/fixture/closure", async route => {
        const request = route.request();
        if (request.method() === "GET") {
          reads++;
          return route.fulfill({ body: ended ? "ended" : "active" });
        }
        expect(request.postDataJSON()).toEqual({ id: "course", status: "ended" });
        if (++writes === 1) {
          ended = committed;
          return route.abort("connectionreset");
        }
        ended = true;
        return route.fulfill({ json: { success: true } });
      });
      page.on("dialog", async dialog => {
        expect(dialog.type()).toBe("confirm");
        await dialog.accept();
      });
      await page.goto("/tests/browser/index.html?closing");
      await page.getByText("수업 관리", { exact: true }).click();
      await page.getByRole("button", { name: "수업 종료", exact: true }).click();
      await expect.poll(() => reads).toBeGreaterThanOrEqual(2);
      if (!committed) {
        const retry = page.getByRole("button", { name: "수업 종료 재시도" });
        await expect(retry).toBeVisible();
        await page.evaluate(() => window.dispatchEvent(new Event("online")));
        await expect.poll(() => reads).toBeGreaterThanOrEqual(3);
        expect(writes).toBe(1);
        await retry.click();
      }
      const report = page.getByRole("link", { name: "결과 리포트" });
      await expect(report).toHaveAttribute("href", "/protected/metaverse/course");
      await expect(page.getByRole("status").filter({ hasText: "수업이 종료됐습니다" })).toBeVisible();
      await page.reload();
      await expect(report).toBeVisible();
      await expect(page.getByRole("button", { name: /수업 종료/ })).toHaveCount(0);
      expect(writes).toBe(committed ? 1 : 2);
    });
  }

  test(`진행 중인 핀플레이 수업에서 QR과 OX 현황판을 연다 (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await page.goto("/tests/browser/index.html?detail=active");
    const link = page.getByRole("link", { name: "실시간 현황판 · OX 진행" });
    const live = "/protected/metaverse/fixture/live";
    await expect(link).toHaveAttribute("href", live);
    await page.getByRole("button", { name: "QR 코드 표시" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/핀플레이 캠퍼스 · 수업 QR 코드/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.route(live, route => route.fulfill({ body: "OX" }));
    await link.press("Enter");
    await expect(page).toHaveURL(live);
  });

  test(`핀플레이 수업 공간과 교육 설정을 함께 제출한다 (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 780 });
    await page.goto("/tests/browser/index.html");
    await page.getByRole("button", { name: "새 수업 추가" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#name").fill("기업 재무 워크숍");
    await dialog.locator("#clientId").selectOption("client");
    await dialog.locator("#managerId").selectOption("manager");
    await dialog.getByText("핀플레이", { exact: true }).click();
    await expect(
      dialog.locator('input[name="loginMethod"][value="qr"]'),
    ).toBeChecked();
    await expect(dialog.getByRole("radio", { name: "성인" })).toBeChecked();
    const maps = dialog.getByRole("group", { name: "수업 공간" });
    const campus = maps.getByRole("radio", { name: "핀플레이 캠퍼스" });
    const yeouido = maps.getByRole("radio", { name: "여의도 금융지구" });
    await expect(campus).toBeChecked();
    await campus.press("ArrowRight");
    await expect(yeouido).toBeChecked();
    await expect(maps.getByText("여의도 금융지구에 입장합니다")).toBeVisible();
    await maps.locator('img[src="/program/campus.webp"]').click();
    await expect(campus).toBeChecked();
    await maps.locator('img[src="/program/yeouido.webp"]').click();
    await expect(yeouido).toBeChecked();
    await expect
      .poll(() =>
        maps
          .locator("img")
          .evaluateAll(
            (imgs: HTMLImageElement[]) =>
              imgs.filter((img) => img.naturalWidth > 0).length,
          ),
      )
      .toBe(2);
    const cash = dialog.getByRole("spinbutton", { name: /시작 자금/ });
    await expect(cash).toHaveValue("300");
    await dialog.getByRole("radio", { name: "초등" }).check();
    await expect(cash).toHaveValue("10");
    await dialog.getByRole("radio", { name: "성인" }).check();
    await dialog.getByRole("button", { name: "선택 해제" }).click();
    await expect(
      dialog.getByText("주제를 하나 이상 선택하세요."),
    ).toBeVisible();
    await dialog.getByRole("checkbox", { name: /돈 불리기/ }).check();
    await expect(dialog.getByText("단일 주제")).toBeVisible();
    await dialog.getByRole("checkbox", { name: /돈 지키기/ }).check();
    await expect(dialog.getByText(/복수 주제 · 2개/)).toBeVisible();
    await cash.fill("250");
    await dialog.getByRole("spinbutton", { name: /수업 시간/ }).fill("90");
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBe(0);
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toHaveCount(0);
    const submitted = await page.evaluate(
      () => (window as Window & { submittedProgram?: string }).submittedProgram,
    );
    expect(JSON.parse(submitted!)).toEqual({
      audience: "adult",
      topics: ["invest", "protect"],
      startingCash: 2_500_000,
      durationMinutes: 90,
      mapTheme: "yeouido",
    });
    await page.getByText("수업 관리", { exact: true }).click();
    await page.getByRole("button", { name: "수정", exact: true }).click();
    await expect(yeouido).toBeChecked();
    await expect(cash).toHaveValue("250");
    await campus.check();
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toHaveCount(0);
    const edited = await page.evaluate(
      () => (window as Window & { submittedProgram?: string }).submittedProgram,
    );
    expect(JSON.parse(edited!)).toEqual({
      ...JSON.parse(submitted!),
      mapTheme: "campus",
    });
  });
}

test("준비 중·종료·공개 체험·다른 프로그램 수업은 OX 진행 링크를 숨긴다", async ({ page }) => {
  for (const detail of ["setting", "ended", "open", "stock"]) {
    await page.goto(`/tests/browser/index.html?detail=${detail}`);
    await expect(page.getByRole("button", { name: "QR 코드 표시" })).toBeVisible();
    await expect(page.getByRole("link", { name: /OX 진행/ })).toHaveCount(0);
  }
});
