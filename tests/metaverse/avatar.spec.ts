import { expect, test } from "./entry-fixture";

test.describe("핀플레이 아바타", () => {
  test("직접 입력한 닉네임만 표시하고 캐릭터에 따라 이름을 만들지 않는다", async ({
    page, localEntry,
  }) => {
    await localEntry.open();
    const input = page.getByLabel(/닉네임/);
    const label = page.getByText("별빛하늘", { exact: true });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await input.fill("  별빛하늘  ");
    await expect(label).toBeVisible();
    await button("랜덤 조합").click();
    await expect(label).toBeVisible();
    await input.fill("   ");
    await expect(label).toHaveCount(0);
    await expect(
      page.getByText(/^(Lily|Noah|Mia|Owen|Zoe|Leo|Ella|Jay|Luna|Finn|Max|Ruby|Pip)$/),
    ).toHaveCount(0);
    // A player is still free to enter the same nickname as an NPC.
    await input.fill("Lily");
    await expect(page.getByText("Lily", { exact: true })).toBeVisible();
    await input.clear();
    await expect(page.getByText("Lily", { exact: true })).toHaveCount(0);
  });

  test("옷장과 입장 화면에서 렌더러를 유지하고 동작 줄이기에서도 수동 회전한다", async ({
    page, localEntry,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (/X4122|THREE\.WebGLProgram: Shader Error/.test(message.text())) errors.push(message.text());
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await localEntry.open();
    const preview = page.getByRole("button", { name: /3D 캐릭터 미리보기/ });
    const canvas = preview.locator("canvas");
    await expect(canvas).toBeVisible({ timeout: 15000 });
    await preview.scrollIntoViewIfNeeded();
    const original = await canvas.elementHandle();
    await expect(page.getByRole("button", { name: "Noah", exact: true })).toHaveCount(0);
    await expect(page.getByText("Lily", { exact: true })).toHaveCount(0);
    const before = await preview.screenshot();
    await preview.press("ArrowRight");
    await expect.poll(async () => (await preview.screenshot()).equals(before)).toBe(false);
    await page.getByRole("button", { name: "스타일 꾸미기", exact: true }).click();
    const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    const tab = (name: string) => wardrobe.getByRole("tab", { name, exact: true });
    await expect(wardrobe.getByRole("tab")).toHaveCount(2);
    await expect(wardrobe.getByText("기본 코디")).toHaveCount(0);
    await expect(wardrobe.getByText(/Lily|Pip/)).toHaveCount(0);
    await wardrobe.getByRole("button", { name: "로봇으로 전환" }).click();
    await expect(wardrobe.getByText(/로봇 캐릭터를 선택/)).toBeVisible();
    await tab("외모").press("ArrowRight");
    await expect(tab("의상 · 아이템")).toBeFocused();
    await expect(tab("모자")).toHaveAttribute("aria-selected", "true");
    await expect(wardrobe.locator("img")).toHaveCount(6, { timeout: 15000 });
    await wardrobe.getByRole("button", { name: /금융왕/ }).click();
    await tab("모자").press("Home");
    await expect(wardrobe.getByText(/로봇은 전용 수트/)).toBeVisible();
    await wardrobe.getByRole("button", { name: /스타일 적용하기/ }).click();
    await expect(wardrobe).toHaveCount(0);
    await expect(page.getByText("Pip", { exact: true })).toHaveCount(0);
    await expect(canvas).toBeVisible();
    expect(await canvas.evaluate((el, first) => el === first, original)).toBe(true);
    expect(errors).toEqual([]);
  });

  test("외모와 의상은 따로 선택하고, 적용한 뒤 다시 열거나 취소해도 유지한다", async ({ page, localEntry }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await localEntry.open();
    const open = page.getByRole("button", { name: "스타일 꾸미기", exact: true });
    const dialog = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    const pick = (name: string) => dialog.getByRole("radio", { name, exact: true });
    const button = (name: string) => dialog.getByRole("button", { name, exact: true });
    const tab = (name: string) => dialog.getByRole("tab", { name, exact: true });
    await page.getByPlaceholder("이름 또는 닉네임 입력").fill("FinTester");
    await open.click();
    await expect(dialog.getByText("FinTester")).toBeVisible();
    const canvas = dialog.locator("canvas");
    await expect(canvas).toBeVisible({ timeout: 15000 });
    const first = await canvas.elementHandle();
    const before = await canvas.screenshot();
    await expect(pick("긴 생머리")).toBeChecked();
    await pick("여성").press("ArrowRight");
    await expect(pick("남성")).toBeChecked();
    await expect(pick("긴 생머리")).toBeChecked();
    await expect(pick("달걀형")).toBeChecked();
    for (const shape of ["하이 번", "더블 번", "둥근형", "사각형", "긴 얼굴", "하트 눈", "강아지 눈", "졸린 눈"]) {
      await pick(shape).check();
      await expect(pick(shape)).toBeChecked();
    }
    const changes = ["하트형", "웨이브", "라벤더 퍼플", "캐러멜", "고양이 눈", "에메랄드"];
    for (const name of changes) await pick(name).check();
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
    expect(await canvas.evaluate((el, original) => el === original, first)).toBe(true);
    const fullLength = await canvas.screenshot();
    await button("얼굴 확대").click();
    await expect.poll(async () => (await canvas.screenshot()).equals(fullLength)).toBe(false);
    await expect(button("전신 보기")).toBeVisible();
    await tab("의상 · 아이템").click();
    await expect(dialog.getByRole("tablist", { name: "아이템 종류" }).getByRole("tab")).toHaveCount(
      4,
    );
    await expect(dialog.locator("img")).toHaveCount(12, { timeout: 15000 });
    expect(
      await dialog
        .locator("img")
        .evaluateAll((images) => new Set(images.map((img) => img.getAttribute("src"))).size),
    ).toBe(12);
    await expect(button("얼굴 확대")).toBeVisible();
    await button("레드 후디").click();
    await button("의상 초기화").click();
    await expect(button("차콜 재킷")).toHaveAttribute("aria-pressed", "true");
    await button("레드 후디").click();
    await pick("골드 앰버").check();
    await tab("안경").click();
    await expect(dialog.locator("img")).toHaveCount(3, { timeout: 15000 });
    await button("라운드 메탈 안경").click();
    await button("착용 안 함").click();
    await expect(button("라운드 메탈 안경")).toHaveAttribute("aria-pressed", "false");
    await tab("안경").press("End");
    await expect(tab("펫")).toBeFocused();
    await expect(dialog.locator("img")).toHaveCount(4, { timeout: 15000 });
    await button("코기 강아지 펫").click();
    await button("코기 강아지 펫").click();
    await expect(button("펫 없이")).toBeDisabled();
    await button("치즈 고양이 펫").click();
    await tab("외모").click();
    await button("로봇으로 전환").click();
    await expect(dialog.getByText("FinTester", { exact: true })).toBeVisible();
    await tab("의상 · 아이템").click();
    await button("캠퍼스 볼캡").click();
    await tab("외모").click();
    await button("사람으로 전환").click();
    await expect(pick("웨이브")).toBeChecked();
    expect(await canvas.evaluate((el, original) => el === original, first)).toBe(true);
    await button("스타일 적용하기").click();
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect(page.getByText("FinTester", { exact: true })).toBeVisible();
    await open.click();
    for (const name of ["남성", ...changes]) await expect(pick(name)).toBeChecked();
    await tab("의상 · 아이템").click();
    await expect(button("레드 후디")).toHaveAttribute("aria-pressed", "true");
    await expect(pick("골드 앰버")).toBeChecked();
    await tab("펫").click();
    await expect(button("치즈 고양이 펫")).toHaveAttribute("aria-pressed", "true");
    await button("펫 없이").click();
    await tab("모자").click();
    await expect(button("캠퍼스 볼캡")).toHaveAttribute("aria-pressed", "true");
    await tab("외모").click();
    await pick("단발").check();
    await pick("사각형").check();
    await expect(pick("단발")).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
    await open.click();
    await expect(pick("웨이브")).toBeChecked();
    await expect(pick("하트형")).toBeChecked();
    await expect(pick("고양이 눈")).toBeChecked();
    await tab("의상 · 아이템").click();
    await tab("펫").click();
    await expect(button("치즈 고양이 펫")).toHaveAttribute("aria-pressed", "true");
  });

  test("작은 가로 화면에서도 목록과 적용 버튼을 함께 보고 회전 후 선택을 유지한다", async ({ page, localEntry }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await localEntry.open();
    await page.locator('[aria-label^="3D"] canvas').first().waitFor();
    await page.getByRole("button", { name: "스타일 꾸미기", exact: true }).click();
    const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    const apply = wardrobe.getByRole("button", { name: /스타일 적용하기/ });
    const list = wardrobe.getByRole("tabpanel", { name: "외모" });
    await expect.poll(() => list.evaluate((el) => el.clientHeight)).toBeGreaterThan(160);
    await expect(apply).toBeInViewport({ ratio: 1 });
    await wardrobe.getByRole("tab", { name: "의상 · 아이템" }).click();
    const hoodie = wardrobe.getByRole("button", { name: "레드 후디" });
    await hoodie.click();
    for (const [width, height] of [[667, 375], [844, 390], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await expect(apply).toBeInViewport({ ratio: 1 });
      await expect(hoodie).toHaveAttribute("aria-pressed", "true");
      expect(await wardrobe.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await apply.click();
    await expect(wardrobe).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await expect(page.getByLabel(/닉네임/)).toBeVisible();
    // The preview can be clipped by its frame without causing page overflow.
    const preview = page.getByRole("region", { name: "내 캐릭터" }).locator("canvas");
    for (const [width, height] of [[320, 568], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => preview.evaluate((canvas) => {
        const { left, right, width, height } = canvas.getBoundingClientRect();
        return left >= 0 && right <= innerWidth && Math.abs(left + right - innerWidth) < 2 &&
          width > 0 && Math.abs(width - height) < 1;
      })).toBe(true);
    }
  });

  test("WebGL을 사용할 수 없을 때 모바일에서 2D 미리보기와 선택 기능을 유지한다", async ({
    page, localEntry,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value: function (type: string, ...args: unknown[]) {
          return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...args]);
        },
      });
    });
    await localEntry.open();
    await page.getByRole("button", { name: "스타일 꾸미기", exact: true }).click();
    const wardrobe = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    await expect(wardrobe.locator('svg[viewBox="0 0 120 120"]').first()).toBeVisible({
      timeout: 15000,
    });
    await expect(wardrobe.getByRole("button", { name: /스타일 적용하기/ })).toBeInViewport();
    await wardrobe.getByRole("radio", { name: "실버 그레이" }).check();
    await wardrobe.getByRole("radio", { name: "눈웃음" }).check();
    await expect(
      wardrobe.locator('svg[viewBox="0 0 120 120"] path[fill="#94A3B8"]').first(),
    ).toBeVisible();
    await wardrobe.getByRole("tab", { name: "의상 · 아이템" }).click();
    const coat = wardrobe.getByRole("button", { name: "네이비 재킷" });
    await expect(coat.locator('svg[viewBox="0 0 120 120"]')).toBeVisible();
    await coat.click();
    await expect(coat).toHaveAttribute("aria-pressed", "true");
    expect(await wardrobe.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(wardrobe.getByRole("button", { name: /스타일 적용하기/ })).toBeInViewport();
    await wardrobe.getByRole("button", { name: /랜덤 코디/ }).click();
    await wardrobe.getByRole("button", { name: /스타일 적용하기/ }).click();
    await expect(wardrobe).toHaveCount(0);
    await expect(page.locator('svg[viewBox="0 0 120 120"]')).toBeVisible();
  });
});
