import { expect, test } from "@playwright/test";

test.describe("핀플레이 캐릭터 연령대", () => {
  test("교육 대상에 맞게 추천하고, 직접 선택한 외모를 유지한다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const audience = page.getByRole("group", { name: "교육 대상을 선택해 주세요" });
    const open = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
    const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    const ages = wardrobe.getByRole("group", { name: "연령대" });
    const pick = (name: string) => ages.getByRole("radio", { name, exact: true });
    const button = (name: string) => wardrobe.getByRole("button", { name, exact: true });

    await open.click();
    await expect(ages.getByRole("radio")).toHaveCount(4);
    await expect(pick("청년")).toBeChecked();
    await button("스타일 꾸미기 닫기").click();
    await audience.getByText("중·고등", { exact: true }).click();
    await open.click();
    await expect(pick("청소년")).toBeChecked();
    await button("스타일 꾸미기 닫기").click();
    await audience.getByText("초등", { exact: true }).click();
    await open.click();
    await expect(pick("어린이")).toBeChecked();

    const canvas = wardrobe.locator("canvas");
    await expect(canvas).toBeVisible({ timeout: 15000 });
    const before = await canvas.screenshot();
    await pick("어린이").press("ArrowLeft");
    await expect(pick("중장년")).toBeChecked();
    await expect(pick("중장년")).toBeFocused();
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
    await wardrobe.getByRole("radio", { name: "남성" }).check();
    await button("로봇으로 전환").click();
    await expect(ages).toHaveCount(0);
    await button("사람으로 전환").click();
    await expect(pick("중장년")).toBeChecked();
    await button("랜덤 코디").click();
    await expect(pick("중장년")).toBeChecked();
    await button("스타일 적용하기").click();

    await expect(audience.getByRole("radio", { name: "초등" })).toBeChecked();
    await audience.getByText("성인", { exact: true }).click();
    await page.getByRole("button", { name: "랜덤 조합" }).click();
    await open.click();
    await expect(pick("중장년")).toBeChecked();
    await pick("청소년").check();
    await page.keyboard.press("Escape");
    await open.click();
    await expect(pick("중장년")).toBeChecked();
  });

  test.describe("모바일", () => {
    test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3 });

    test("작은 화면과 가로 모드에서 연령대를 터치로 바꾸고 적용한다", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto("/?grade=high");
      const open = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
      const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
      const ages = wardrobe.getByRole("group", { name: "연령대" });
      const apply = wardrobe.getByRole("button", { name: "스타일 적용하기" });
      await open.tap();
      await expect(ages.getByRole("radio", { name: "청소년" })).toBeChecked();
      for (const [width, height, name] of [
        [320, 568, "중장년"],
        [568, 320, "어린이"],
        [844, 390, "청년"],
        [390, 844, "중장년"],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect(apply).toBeInViewport({ ratio: 1 });
        await expect(ages, `${width}×${height} 연령대 전체 노출`).toBeInViewport({ ratio: 1 });
        const fits = await ages.evaluate((el) =>
          [...el.querySelectorAll("label")].every((label) =>
            label.clientWidth >= 44 && label.clientHeight >= 44 && label.scrollWidth <= label.clientWidth,
          ),
        );
        expect(fits).toBe(true);
        const choice = ages.getByRole("radio", { name, exact: true });
        await choice.tap();
        await expect(choice).toBeChecked();
      }
      await apply.tap();
      await open.tap();
      await expect(ages.getByRole("radio", { name: "중장년" })).toBeChecked();
    });
  });
});
