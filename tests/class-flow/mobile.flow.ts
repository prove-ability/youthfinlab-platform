import { beforeAll, afterAll, it, expect, vi } from "vitest";
import {
  chromium,
  webkit,
  devices,
  expect as ui,
  type BrowserContext,
  type Browser,
} from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { createRequire } from "node:module";
import { and, eq, gt } from "drizzle-orm";
import { db, engine } from "../database";
import * as schema from "../../packages/db/src/schema";
import { admin } from "../identity";
import { requestCookies } from "./cookies";
import { login } from "../../apps/stock-sim/actions/auth";
import { getStocksForInvest } from "../../apps/stock-sim/actions/stocks";
import { getStockHistory } from "../../apps/stock-sim/actions/stockHistory";
import { getTransactionHistory } from "../../apps/stock-sim/actions/transactions";
import { buyStock, sellStock } from "../../apps/stock-sim/actions/trades";
import {
  getStudentMarketScenario,
  saveMarketDecision,
} from "../../apps/stock-sim/actions/marketScenario";
import {
  configureMarketScenario,
  getMarketScenarioAdmin,
} from "../../apps/admin/src/actions/marketScenarioActions";
import { getGameManagementData } from "../../apps/admin/src/actions/gameActions";
import { incrementDayAndPayAllowance, updateClassCurrentDay } from "../../apps/admin/src/actions/classActions";
import { generateGameData } from "../../apps/admin/src/actions/gameDataActions";
import { updateClassStatus } from "../../apps/admin/src/actions/classActions";

const useWebKit = process.env.CLASS_FLOW_BROWSER === "webkit";
const ios = useWebKit || process.env.CLASS_FLOW_BROWSER === "iphone-chrome";
let browser: Browser;
let site: ViteDevServer;
let origin: string;

beforeAll(async () => {
  const { generateDrizzleJson, generateMigration } = createRequire(
    import.meta.url,
  )("drizzle-kit/api");
  for (const sql of await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  ))
    await engine.exec(sql);
  site = await createServer({
    configFile: "tests/class-flow/vite.config.mts",
    server: { host: "127.0.0.1", port: 0 },
  });
  await site.listen();
  origin = site.resolvedUrls!.local[0]!.replace(/\/$/, "");
  browser = useWebKit
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
});
afterAll(async () => {
  await browser?.close();
  await site?.close();
  await engine.close();
});

async function seedCourse(days: number, selectedStockIds?: string[], code = "FLOW" + days) {
  const [client] = await db
    .insert(schema.clients)
    .values({ name: "교육기관", createdBy: admin.id })
    .returning();
  const [manager] = await db
    .insert(schema.managers)
    .values({ name: "강사", createdBy: admin.id, clientId: client.id })
    .returning();
  const [course] = await db
    .insert(schema.classes)
    .values({
      name: code,
      code,
      createdBy: admin.id,
      clientId: client.id,
      managerId: manager.id,
      totalDays: days,
      selectedStockIds,
    })
    .returning();
  return course;
}

async function seed(days: number, classCode?: string) {
  const course = await seedCourse(days, undefined, classCode);
  await configureMarketScenario({ classId: course.id, difficulty: "normal" });
  if (days === 6) {
    const record = await db.query.classMarketScenarios.findFirst({
      where: eq(schema.classMarketScenarios.classId, course.id),
    });
    const scenario = {
      ...record!.scenario,
      days: record!.scenario.days.slice(0, days),
    };
    await db
      .update(schema.classMarketScenarios)
      .set({ scenario })
      .where(eq(schema.classMarketScenarios.classId, course.id));
    for (const table of [schema.classStockPrices, schema.news])
      await db
        .delete(table)
        .where(and(eq(table.classId, course.id), gt(table.day, days)));
  }
  await db
    .update(schema.classes)
    .set({ status: "active", totalDays: days })
    .where(eq(schema.classes.id, course.id));
  await seedStudent(course.id);
  return course.code;
}

async function seedStudent(classId: string) {
  const [guest] = await db
    .insert(schema.guests)
    .values({
      classId,
      name: "학생",
      loginId: "student",
      password: "class-password",
      mobilePhone: "",
      affiliation: "",
      grade: "",
    })
    .returning();
  const [wallet] = await db
    .insert(schema.wallets)
    .values({ guestId: guest.id, balance: "100000" })
    .returning();
  await db.insert(schema.transactions).values({
    classId,
    walletId: wallet.id,
    type: "deposit",
    subType: "benefit",
    day: 1,
    price: wallet.balance,
    quantity: 0,
  });
}

async function submitLogin(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return login(form);
}

// Only replace Next's action transport and cookie-store boundary. The production login,
// trade, Day advancement and review actions all use the same isolated database.
async function connect(
  context: BrowserContext,
  actions: Record<string, (...args: any[]) => Promise<unknown>>,
) {
  await context.route("**/__class_flow/*", async (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop()!;
    try {
      if (!Object.hasOwn(actions, name))
        throw Error("Unexpected action " + name);
      const cookies = await context.cookies(origin);
      const pending: Parameters<BrowserContext["addCookies"]>[0] = [];
      const result = await requestCookies.run(
        {
          get: (key) => cookies.find((cookie) => cookie.name === key),
          set: (key, value, options) => {
            pending.push({
              name: key,
              value,
              url: origin,
              httpOnly: options.httpOnly,
              sameSite: "Lax",
            });
          },
        },
        () => actions[name]!(...route.request().postDataJSON()),
      );
      if (pending.length) await context.addCookies(pending);
      await route.fulfill({ json: result });
    } catch (error) {
      console.error(name, error);
      await route.fulfill({ status: 500, body: String(error) });
    }
  });
}

it.each([6, 10])(
  "%i-day class: student login, buy, sell, teacher advancement and portfolio review",
  async (days) => {
    const code = await seed(days);
    const device = ios ? devices["iPhone 13"] : devices["Pixel 7"];
    const student = await browser.newContext(device);
    const teacher = await browser.newContext(device);
    try {
      await connect(student, {
        login: submitLogin,
        getStocksForInvest,
        getTransactionHistory,
        getStockHistory,
        buyStock,
        sellStock,
        getStudentMarketScenario,
        saveMarketDecision,
      });
      await connect(teacher, {
        getGameManagementData,
        getMarketScenarioAdmin,
        incrementDayAndPayAllowance,
      });
      student.setDefaultTimeout(12000);
      teacher.setDefaultTimeout(12000);
      const page = await student.newPage();
      page.on("pageerror", (error) => console.error(error.message));
      const url = origin + "/tests/class-flow/index.html";
      await page.goto(url);
      await page.getByLabel("수업 코드").fill(code);
      await page.getByLabel("아이디").fill("student");
      await page.getByLabel("비밀번호", { exact: true }).fill("wrong");
      await page.getByRole("button", { name: "로그인하기" }).click();
      await ui(page.getByRole("alert")).toContainText("올바르지 않습니다");
      await ui(page.getByLabel("수업 코드")).toHaveValue("");
      await page.getByLabel("수업 코드").fill(code);
      await page.getByLabel("아이디").fill("student");
      await page.getByLabel("비밀번호", { exact: true }).fill("class-password");
      await page.getByRole("button", { name: "로그인하기" }).click();

      const stock = page.getByRole("heading", {
        name: "새싹테크",
        exact: true,
      });
      await stock.click();
      const quantity = page.getByRole("spinbutton");
      const max = page.getByRole("button", { name: "최대", exact: true });
      const minus = page.getByLabel("1주 줄이기");
      const plus = page.getByLabel("1주 늘리기");
      await ui(minus).toBeDisabled();
      await max.click();
      await ui(quantity).toHaveValue("10");
      await ui(plus).toBeDisabled();
      await ui(max).toBeDisabled();
      await minus.click();
      await ui(quantity).toHaveValue("9");
      await plus.click();
      await ui(quantity).toHaveValue("10");
      await quantity.fill("2");
      await page.getByRole("button", { name: "살래요!", exact: true }).click();
      await page.getByRole("button", { name: "확인", exact: true }).click();
      await ui(page.getByText("매수 완료!", { exact: true })).toBeVisible();
      await ui(
        page.locator("#root").getByText("80,000원", { exact: true }),
      ).toBeVisible();
      await ui(page.getByRole("spinbutton")).toHaveCount(0);
      await ui(
        page.locator("#root").getByText("2주", { exact: true }),
      ).toBeVisible();
      await stock.click();
      await page.getByRole("button", { name: "팔래요", exact: true }).click();
      await quantity.fill("1");
      await max.click();
      await ui(quantity).toHaveValue("2");
      await ui(plus).toBeDisabled();
      await quantity.fill("1");
      await page.getByRole("button", { name: "팔래요!", exact: true }).click();
      await page.getByRole("button", { name: "확인", exact: true }).click();
      await ui(page.getByText("매도 완료!", { exact: true })).toBeVisible();
      await ui(
        page.locator("#root").getByText("1주", { exact: true }),
      ).toBeVisible();
      await ui(
        page.locator("#root").getByText("90,000원", { exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "홈", exact: true }).click();
      await page.getByText("기존 판단을 유지했어요", { exact: true }).click();
      await page
        .getByRole("textbox")
        .fill("한 주를 남겨 가격 변화를 관찰합니다.");
      await page.getByRole("button", { name: "선택 이유 저장" }).click();
      await ui(page.getByText("선택 이유를 저장했어요.")).toBeVisible();
      await ui(page.getByText("선택과 결과 돌아보기")).toHaveCount(0);

      const control = await teacher.newPage();
      control.on("dialog", (dialog) => dialog.accept());
      await control.goto(url + "?view=teacher");
      await ui(
        control.getByText("기록 완료 1 / 전체 1명", { exact: false }),
      ).toBeVisible();
      await control.getByRole("button", { name: "Day +1 · 용돈 지급" }).click();
      await ui(control.getByText("Day 2 · 이유 기록 현황")).toBeVisible();
      await page.reload();
      const review = page
        .locator("details")
        .filter({ has: page.getByRole("heading", { name: "그때의 내 자산" }) });
      await ui(review).toContainText("Day 1 → 2");
      await ui(review).toContainText("한 주를 남겨 가격 변화를 관찰합니다.");
      await ui(review).toContainText(
        "Day 1 마감 100,000원 → 다음 Day 시세 적용 100,400원",
      );
      await ui(review).toContainText("시세 변동 손익 +400원");
      await ui(review).toContainText("지원금 100,000원");
      const reason = page.getByRole("radio", { name: "기존 판단을 유지했어요" });
      await reason.check();
      await page.getByRole("button", { name: "선택 이유 저장" }).click();
      await ui(page.getByText("선택 이유를 저장했어요.")).toBeVisible();
      await page.reload();
      await ui(reason).toBeChecked();
      await ui(page.getByText("선택 이유를 저장했어요.")).toBeVisible();
      await control.getByRole("button", { name: "기록 현황 새로고침" }).click();
      await ui(control.getByText("기록 완료 1 / 전체 1명", { exact: false })).toBeVisible();
      await page.getByRole("link", { name: "투자", exact: true }).click();
      await ui(
        page.locator("#root").getByText("190,000원", { exact: true }),
      ).toBeVisible();
      expect(
        (await teacher.cookies()).some((c) => c.name === "guests_session"),
      ).toBe(false);
    } finally {
      await Promise.all([student.close(), teacher.close()]);
    }
  },
);

it("resets the order after selling all shares and reopening the same stock", async () => {
  const code = await seed(10, "RESET");
  const student = await browser.newContext(ios ? devices["iPhone 13"] : devices["Pixel 7"]);
  try {
    await connect(student, {
      login: submitLogin, getStocksForInvest, getTransactionHistory,
      getStockHistory, buyStock, sellStock, getStudentMarketScenario,
    });
    const page = await student.newPage();
    await page.goto(origin + "/tests/class-flow/index.html");
    await page.getByLabel("수업 코드").fill(code);
    await page.getByLabel("아이디").fill("student");
    await page.getByLabel("비밀번호", { exact: true }).fill("class-password");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("로그인하기").click();
    const stock = page.getByRole("heading", { name: "새싹테크", exact: true });
    const quantity = page.getByRole("spinbutton");
    const total = page.getByText("총 금액", { exact: true }).locator("..");
    await stock.click();
    await quantity.fill("2");
    await button("살래요!").click();
    await button("확인").click();
    await ui(page.getByText("매수 완료!", { exact: true })).toBeVisible();
    await ui(quantity).toHaveCount(0);

    await stock.click();
    await button("팔래요").click();
    await quantity.fill("1");
    await button("최대").click();
    await ui(quantity).toHaveValue("2");
    await ui(total).toHaveText("총 금액20,000원");
    await button("팔래요!").click();
    await button("확인").click();
    await ui(page.getByText("매도 완료!", { exact: true })).toBeVisible();
    await ui(quantity).toHaveCount(0);
    await ui(page.locator("#root").getByText("100,000원", { exact: true })).toBeVisible();

    await stock.click();
    await ui(quantity).toHaveValue("1");
    await ui(button("살래요")).toHaveAttribute("aria-pressed", "true");
    await ui(total).toHaveText("총 금액10,000원");
    await button("팔래요").click();
    await ui(quantity).toHaveValue("0");
    await ui(quantity).toBeDisabled();
    await ui(total).toHaveText("총 금액0원");
    for (const name of ["최대", "1주 늘리기", "1주 줄이기", "팔래요!"])
      await ui(button(name)).toBeDisabled();
    await button("살래요").click();
    await ui(quantity).toHaveValue("1");
    await ui(button("살래요!")).toBeEnabled();
  } finally {
    await student.close();
  }
});

it("renders all 20 selected stocks on the student investment screen on Days 1 and 2", async () => {
  const catalog = await db.insert(schema.stocks).values(
    Array.from({ length: 21 }, (_, i) => ({
      name: "브라우저 종목 " + String(i + 1).padStart(2, "0"),
      industrySector: "IT",
      marketCountryCode: "KR" as const,
      createdBy: admin.id,
    })),
  ).returning();
  const selected = catalog.slice(1);
  const course = await seedCourse(3, selected.map((stock) => stock.id));
  const days = [1, 2, 3].map((day) => ({
    day,
    news: [],
    prices: selected.map((stock, i) => ({ stockId: stock.id, price: day * 10000 + i })),
  }));
  vi.stubEnv("OPENAI_API_KEY", "test");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ days }) } }],
  })));
  try {
    expect(await generateGameData({ classId: course.id, totalDays: 3, stocks: selected }))
      .toMatchObject({ success: true });
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
  expect((await updateClassStatus(course.id, "active")).success).toBe(true);
  await seedStudent(course.id);

  const device = ios ? devices["iPhone 13"] : devices["Pixel 7"];
  const student = await browser.newContext(device);
  const teacher = await browser.newContext(device);
  try {
    await connect(student, { login: submitLogin, getStocksForInvest, getTransactionHistory, getStockHistory, getStudentMarketScenario });
    await connect(teacher, { getGameManagementData, getMarketScenarioAdmin, incrementDayAndPayAllowance, updateClassCurrentDay });
    const page = await student.newPage();
    const control = await teacher.newPage();
    const alerts: string[] = [];
    control.on("dialog", async (dialog) => {
      alerts.push(dialog.message());
      await dialog.accept();
    });
    const url = origin + "/tests/class-flow/index.html";
    await page.goto(url);
    await page.getByLabel("수업 코드").fill(course.code);
    await page.getByLabel("아이디").fill("student");
    await page.getByLabel("비밀번호", { exact: true }).fill("class-password");
    await page.getByRole("button", { name: "로그인하기" }).click();

    for (const day of [1, 2]) {
      if (day === 2) {
        await control.goto(url + "?view=teacher");
        const progress = control.getByRole("region", { name: "현재 수업 진행" });
        await ui(progress.getByText(course.name, { exact: true })).toBeVisible();
        await progress.getByRole("button", { name: "Day +1 · 용돈 지급" }).click();
        await ui(progress.getByText("Day 2", { exact: true })).toBeVisible();
        await progress.getByRole("button", { name: "Day −1" }).click();
        await ui(progress.getByText("Day 1", { exact: true })).toBeVisible();
        await progress.getByRole("button", { name: "Day +1 · 용돈 지급" }).click();
        await ui(progress.getByText("Day 2", { exact: true })).toBeVisible();
        await ui.poll(() => alerts.join(" ")).toContain("다시 지급하지 않았습니다");
        await page.reload();
        await ui(page.getByText("200,000원", { exact: true })).toBeVisible();
      }
      await ui(page.getByRole("button", { name: "투자 종목", exact: true })).toBeVisible();
      for (const [i, stock] of selected.entries()) {
        await ui(page.getByRole("heading", { name: stock.name, exact: true })).toBeVisible();
        await ui(page.getByText((day * 10000 + i).toLocaleString("ko-KR") + "원", { exact: true })).toBeVisible();
      }
      await ui(page.getByRole("heading", { name: /^브라우저 종목 / })).toHaveCount(20);
      await ui(page.getByRole("heading", { name: catalog[0].name, exact: true })).toHaveCount(0);
    }
    await page.getByRole("heading", { name: selected[0]!.name, exact: true }).click();
    const slider = page.getByRole("slider", { name: "날짜별 주가" });
    await ui(slider).toHaveAttribute("aria-valuetext", "Day 2 · 20,000원");
    await slider.press("Home");
    await ui(slider).toHaveAttribute("aria-valuetext", "Day 1 · 10,000원");
    await ui(page.getByText("총 금액", { exact: true }).locator("..")).toContainText("20,000원");
  } finally {
    await Promise.all([student.close(), teacher.close()]);
  }
});
