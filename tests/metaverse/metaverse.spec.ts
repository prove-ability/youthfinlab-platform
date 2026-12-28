import { expect, test } from "@playwright/test";

test.describe("유스핀 타운 (apps/metaverse) 릴리스 E2E 점검", () => {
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

  test("completes full student allowance loop without console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /함께 플레이하며 익히는/ }),
    ).toBeVisible();

    // 중·고등 돈 모으기 + 닉네임 즉시 입장
    await page.getByText("중·고등", { exact: true }).click();
    await page.getByRole("radio", { name: /돈 모으기/ }).check();
    const nickname = `E2E참여자${Date.now().toString().slice(-4)}`;
    await page.getByLabel(/닉네임/).fill(nickname);
    await page.getByRole("button", { name: /핀플레이 시작하기/ }).click();

    await page.waitForURL("**/town");

    // 최초 입장 3단계 튜토리얼 자동 표시 확인 및 완료
    const tutorialDialog = page.locator("dialog[open]");
    await expect(tutorialDialog).toBeVisible();
    await expect(
      tutorialDialog.getByText("핀플레이 3단계 이용 안내"),
    ).toBeVisible();
    await tutorialDialog.getByRole("button", { name: /다음 단계/ }).click();
    await tutorialDialog.getByRole("button", { name: /다음 단계/ }).click();
    await tutorialDialog
      .getByRole("button", { name: "핀플레이 시작하기!" })
      .click();
    await expect(tutorialDialog).toHaveCount(0);

    // 브라우저 전체 화면 허용 여부와 관계없이 맵이 가용 공간을 채운다.
    const canvas = page.getByLabel(/핀플레이 2F\/1F 인터랙티브 캠퍼스 맵/);
    await expect(canvas).toBeVisible();
    await expect.poll(() => canvas.evaluate((el) =>
      el.clientWidth === innerWidth && el.clientHeight === innerHeight,
    )).toBe(true);
    await page.getByRole("button", { name: "메뉴", exact: true }).click();
    const menu = page.getByRole("dialog", { name: "캠퍼스 메뉴" });
    await expect(menu.getByText(nickname)).toBeVisible();
    await expect(menu.getByText("300,000원", { exact: true }).first()).toBeVisible();

    // 1. 1F 학교 매점 · 상점: 경제신문(600원) 구매
    await menu.getByRole("button", { name: /학교 매점/ }).click();
    await expect(menu).not.toBeVisible();
    const shopDialog = page.locator("dialog[open]");
    await expect(shopDialog).toBeVisible();
    const newspaperCard = shopDialog
      .locator("div.rounded-2xl")
      .filter({ hasText: "경제신문" })
      .first();
    await newspaperCard.getByRole("button", { name: "구매하기" }).click();
    await expect(shopDialog.getByText(/경제신문 구매 완료/)).toBeVisible();
    await shopDialog.getByRole("button", { name: "창 닫기" }).click();
    await expect(shopDialog).toHaveCount(0);

    // 1-2. 좌측 하단 무료 아바타 꾸미기 스튜디오 열기 및 스타일 저장
    await page.getByRole("button", { name: /무료 아바타 스타일 꾸미기 열기/ }).click();
    const wardrobeDialog = page.getByRole("dialog", { name: /무료 3D 캐릭터/ });
    await expect(wardrobeDialog).toBeVisible();
    await wardrobeDialog.getByRole("button", { name: /랜덤 코디/ }).click();
    await wardrobeDialog.getByRole("button", { name: /스타일 적용하기/ }).click();
    await expect(wardrobeDialog).toHaveCount(0);
    await page.getByRole("button", { name: "전체 화면 종료" }).click();
    await expect(page.getByRole("button", { name: "전체 화면 열기" })).toBeVisible();

    // 2. 2F 금융 교실: 경제신문 초성 힌트 사용 → 버튼 수량 1 → 0 즉시 반영 확인
    await page.getByRole("button", { name: /2F 금융 교실/ }).click();
    const quizDialog = page.locator("dialog[open]");
    await expect(quizDialog).toBeVisible();
    const hintBtn = quizDialog.getByRole("button", {
      name: /경제신문 초성 힌트 \(1장 보유\)/,
    });
    await expect(hintBtn).toBeEnabled();
    await hintBtn.click();
    await expect(quizDialog.getByText(/경제신문 힌트:/)).toBeVisible();
    await expect(
      quizDialog.getByRole("button", { name: /경제신문 초성 힌트 \(0장 보유\)/ }),
    ).toBeDisabled();
    await quizDialog.getByRole("button", { name: "창 닫기" }).click();
    await expect(quizDialog).toHaveCount(0);

    // 3. 2F 체육관 · OX 아레나 실시간 라운드 실행 및 O 확정
    await page.getByRole("button", { name: /체육관 · OX 아레나/ }).click();
    await expect(page.getByText("⭕ OX 광장 진행중 ❌")).toBeVisible();
    await page.getByRole("button", { name: "O 확정" }).click();
    await expect(
      page.getByRole("button", { name: /다음 OX 문제/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "OX 광장 종료" }).click();

    // 4. 2F 학생 중앙은행: 50,000원 저축 입금
    await page.getByRole("button", { name: /학생 중앙은행/ }).click();
    const bankDialog = page.locator("dialog[open]");
    await expect(bankDialog).toBeVisible();
    await bankDialog.getByRole("button", { name: "50,000원", exact: true }).click();
    await bankDialog.getByRole("button", { name: "입금하기" }).click();
    await expect(bankDialog.getByText(/50,000원 저축 완료/)).toBeVisible();
    await bankDialog.getByRole("button", { name: "창 닫기" }).click();
    await expect(bankDialog).toHaveCount(0);

    // 5. 금융 리포트 & 거래 내역서 모달 + PNG 저장/인쇄 버튼 확인
    await page.getByRole("button", { name: "금융 리포트" }).click();
    const reportDialog = page.locator("dialog[open]");
    await expect(reportDialog).toBeVisible();
    await expect(reportDialog.getByText("나의 거래 내역서")).toBeVisible();
    await expect(
      reportDialog.getByRole("button", { name: /이미지 저장 \(PNG\)/ }),
    ).toBeVisible();
    await expect(
      reportDialog.getByRole("button", { name: "인쇄" }),
    ).toBeVisible();
    await reportDialog.getByRole("button", { name: "창 닫기" }).click();

    // 6. 로그아웃 → 입구 페이지 복귀
    await page.getByRole("button", { name: "나가기" }).click();
    await page.waitForURL((url) => url.pathname === "/");
    await expect(
      page.getByRole("heading", { name: /함께 플레이하며 익히는/ }),
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
