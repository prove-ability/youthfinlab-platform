import { expect, test } from "./entry-fixture";

test.describe("핀플레이 아바타", () => {
  test("연령대 선택을 표시하지 않고 수업 캐릭터의 외모를 유지한다", async ({ page, localEntry }) => {
    await localEntry.open();
    const open = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
    const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    const pick = (name: string) => wardrobe.getByRole("radio", { name, exact: true });

    await expect(page.getByText(/연령대/)).toHaveCount(0);
    await open.click();
    await expect(wardrobe.getByRole("group", { name: "연령대" })).toHaveCount(0);
    await pick("사각형").check();
    await pick("볼륨 펌").check();
    await pick("고양이 눈").check();
    await wardrobe.getByRole("button", { name: "스타일 적용하기" }).click();

    await open.click();
    await expect(wardrobe.getByRole("group", { name: "연령대" })).toHaveCount(0);
    for (const chosen of ["사각형", "볼륨 펌", "고양이 눈"]) await expect(pick(chosen)).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("region", { name: "수업 정보" })).toContainText("성인");
  });

  test.describe("모바일", () => {
    test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 3 });

    test("화면 회전 후에도 성별과 피부 톤을 선택하고 강사가 지정한 과정을 유지한다", async ({ page, localEntry }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await localEntry.open();
      const open = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
      const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
      const gender = wardrobe.getByRole("group", { name: "성별" });
      const skin = wardrobe.getByRole("group", { name: /피부 톤/ });
      const apply = wardrobe.getByRole("button", { name: "스타일 적용하기" });
      await open.tap();
      await expect(wardrobe.getByRole("group", { name: "연령대" })).toHaveCount(0);
      for (const [width, height, name] of [
        [320, 568, "남성"],
        [568, 320, "여성"],
        [844, 390, "남성"],
        [390, 844, "여성"],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect(apply).toBeInViewport({ ratio: 1 });
        await expect(gender).toBeInViewport({ ratio: 1 });
        const fits = await gender.evaluate((el) =>
          [...el.querySelectorAll("label")].every((label) =>
            label.clientWidth >= 44 && label.clientHeight >= 44 && label.scrollWidth <= label.clientWidth,
          ),
        );
        expect(fits).toBe(true);
        const choice = gender.getByRole("radio", { name, exact: true });
        await choice.tap();
        await expect(choice).toBeChecked();
      }
      await skin.getByRole("radio", { name: "캐러멜" }).tap();
      await apply.tap();
      await expect(page.getByRole("region", { name: "수업 정보" })).toContainText("성인");
      await open.tap();
      await expect(gender.getByRole("radio", { name: "여성" })).toBeChecked();
      await expect(skin.getByRole("radio", { name: "캐러멜" })).toBeChecked();
    });
  });
});
