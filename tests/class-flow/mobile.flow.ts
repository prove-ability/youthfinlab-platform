import { beforeAll, afterAll, it, expect } from "vitest";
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
import { incrementDayAndPayAllowance } from "../../apps/admin/src/actions/classActions";

const ios = process.env.CLASS_FLOW_BROWSER === "webkit";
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
  browser = ios
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
});
afterAll(async () => {
  await browser?.close();
  await site?.close();
  await engine.close();
});

async function seed(days: number) {
  const [client] = await db
    .insert(schema.clients)
    .values({ name: "교육기관", createdBy: admin.id })
    .returning();
  const [manager] = await db
    .insert(schema.managers)
    .values({ name: "강사", createdBy: admin.id, clientId: client.id })
    .returning();
  const code = "FLOW" + days;
  const [course] = await db
    .insert(schema.classes)
    .values({
      name: code,
      code,
      createdBy: admin.id,
      clientId: client.id,
      managerId: manager.id,
      totalDays: days,
    })
    .returning();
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
  const [guest] = await db
    .insert(schema.guests)
    .values({
      classId: course.id,
      name: "학생",
      loginId: "student",
      password: "class-password",
      mobilePhone: "",
      affiliation: "",
      grade: "",
    })
    .returning();
  await db
    .insert(schema.wallets)
    .values({ guestId: guest.id, balance: "100000" });
  return code;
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
        login: async (fields: Record<string, string>) => {
          const form = new FormData();
          for (const [key, value] of Object.entries(fields))
            form.set(key, value);
          return login(form);
        },
        getStocksForInvest,
        getTransactionHistory,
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
      await page.getByLabel("수업 코드").fill(code);
      await page.getByLabel("아이디").fill("student");
      await page.getByLabel("비밀번호", { exact: true }).fill("class-password");
      await page.getByRole("button", { name: "로그인하기" }).click();

      const stock = page.getByRole("heading", {
        name: "새싹테크",
        exact: true,
      });
      await stock.click();
      await page.getByRole("spinbutton").fill("2");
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
      await page.getByRole("spinbutton").fill("1");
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
