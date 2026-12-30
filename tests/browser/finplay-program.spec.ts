import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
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
    await page.getByRole("button", { name: "수업 수정" }).click();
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
