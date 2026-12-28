import { expect, test } from "./entry-fixture";

test.describe("핀플레이 (apps/metaverse) 릴리스 E2E 점검", () => {
  test("serves favicon, apple-icon, web manifest, security headers, and Korean 404", async ({
    request,
    page,
  }) => {
    const [iconRes, appleRes, manifestRes, homeRes] = await Promise.all([
      request.get("/icon"),
      request.get("/apple-icon"),
      request.get("/manifest.webmanifest"),
      request.get("/"),
    ]);

    expect(iconRes.status()).toBe(200);
    expect(iconRes.headers()["content-type"]).toContain("image/png");

    expect(appleRes.status()).toBe(200);
    expect(appleRes.headers()["content-type"]).toContain("image/png");

    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as {
      short_name?: string;
      display?: string;
    };
    expect(manifestJson.short_name).toBe("핀플레이");
    expect(manifestJson.display).toBe("standalone");

    expect(homeRes.status()).toBe(200);
    expect(homeRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(homeRes.headers()["x-frame-options"]).toBe("SAMEORIGIN");
    expect(homeRes.headers()["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );

    const notFoundRes = await page.goto("/non-existent-metaverse-route");
    expect(notFoundRes?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "페이지를 찾을 수 없어요" }),
    ).toBeVisible();
  });

  test("핀플레이 캠퍼스 배경과 가림용 이미지를 실제 크기로 읽는다", async ({ page }) => {
    await page.goto("/");
    const sizes = await page.evaluate(async () => {
      return Promise.all(["finplay-park.webp", "finplay-depth.png"].map(async (file) => {
        const image = new Image();
        image.src = "/campus/" + file;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }));
    });
    expect(sizes).toEqual([[3840, 2560], [960, 640]]);
  });

  test("수업에 참여하지 않으면 캠퍼스나 불완전한 QR 링크에서 입장할 수 없다", async ({ page }) => {
    await page.goto("/town");
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: /같은 돈으로 시작하면/ })).toBeVisible();
    await expect(page.getByLabel(/닉네임/)).toHaveCount(0);
    await page.goto("/qr-login");
    await expect(page.getByRole("heading", { name: "유효하지 않은 QR 링크입니다" })).toBeVisible();
    await expect(page.getByRole("button", { name: "핀플레이 시작하기" })).toHaveCount(0);
    await expect(page.getByLabel(/닉네임/)).toHaveCount(0);
  });

  test("코드로 확인한 수업만 제출하고 입장 직전 종료된 수업은 캠퍼스로 이동하지 않는다", async ({
    page, localEntry,
  }) => {
    await localEntry.open();
    const info = page.getByRole("region", { name: "수업 정보" });
    await expect(info).toContainText("금융 수업 테스트");
    await expect(info).toContainText("성인");
    await expect(info).toContainText("돈 불리기");
    await expect(info).toContainText("1,230,000원");
    await expect(info).toContainText("55분");
    await expect(page.getByRole("group", { name: "교육 대상을 선택해 주세요" })).toHaveCount(0);
    const nickname = page.getByLabel(/닉네임/);
    await expect(nickname).toHaveJSProperty("required", true);
    await nickname.fill("수업검수");
    await page.getByRole("button", { name: "핀플레이 시작하기" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("테스트 수업이 종료되었습니다.");
    await expect(page).toHaveURL("/");
    expect(localEntry.codes).toEqual(["COURSE42"]);
    expect(localEntry.joins).toHaveLength(1);
    expect(localEntry.joins[0]).toMatchObject({ classCode: "COURSE42", nickname: "수업검수" });
    expect(localEntry.joins[0]).not.toHaveProperty("selection");
  });
});
