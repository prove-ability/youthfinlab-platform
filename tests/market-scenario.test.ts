import { beforeAll, afterAll, it, expect, vi } from "vitest";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import * as schema from "../packages/db/src/schema";
import { db, engine } from "./database";
import { admin, createSession } from "./identity";
import {
  buildCrisisScenario,
  studentMarketView,
} from "../packages/db/src/crisis-engine";
import {
  configureMarketScenario,
  getMarketScenarioAdmin,
} from "../apps/admin/src/actions/marketScenarioActions";
import {
  getStudentMarketScenario,
  saveMarketDecision,
} from "../apps/stock-sim/actions/marketScenario";
import {
  createClass,
  incrementDayAndPayAllowance,
  updateClassStatus,
  updateClassCurrentDay,
  updateClass,
} from "../apps/admin/src/actions/classActions";
import {
  getGameManagementData,
  createStockPrice,
  updateStockPrice,
  deleteStockPrice,
  createGameDay,
} from "../apps/admin/src/actions/gameActions";
import { createNews, deleteNews } from "../apps/admin/src/actions/newsActions";
import { getGameProgress } from "../apps/stock-sim/actions/dashboard";
import { getStocksForInvest } from "../apps/stock-sim/actions/stocks";
import { getNewsByDay } from "../apps/stock-sim/actions/news";
import { getStockHistory } from "../apps/stock-sim/actions/stockHistory";
import { buyStock, sellStock } from "../apps/stock-sim/actions/trades";
vi.mock("../apps/stock-sim/lib/session", () => import("./identity"));
const { generateDrizzleJson, generateMigration } = createRequire(
  import.meta.url,
)("drizzle-kit/api");
beforeAll(async () => {
  for (const sql of await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  ))
    await engine.exec(sql);
});
afterAll(() => engine.close());
async function fixture(configure = true) {
  const [client] = await db
    .insert(schema.clients)
    .values({ name: "격리 테스트", createdBy: admin.id })
    .returning();
  const [manager] = await db
    .insert(schema.managers)
    .values({ name: "강사", createdBy: admin.id, clientId: client.id })
    .returning();
  const [course] = await db
    .insert(schema.classes)
    .values({
      name: "위기 체험",
      code: randomUUID(),
      createdBy: admin.id,
      clientId: client.id,
      managerId: manager.id,
      totalDays: 8,
    })
    .returning();
  const stocks = await db
    .insert(schema.stocks)
    .values(
      ["가상 기술", "가상 생활"].map((name) => ({
        name,
        industrySector: "가상",
        marketCountryCode: "KR" as const,
        createdBy: admin.id,
      })),
    )
    .returning();
  const config = {
    classId: course.id,
    difficulty: "normal" as const,
    stocks: stocks.map((s, i) => ({
      stockId: s.id,
      exposure: i === 0 ? ("sensitive" as const) : ("defensive" as const),
      initialPrice: 10000,
    })),
  };
  if (configure) await configureMarketScenario(config);
  return { course, stocks, config };
}
async function studentFor(classId: string, name = "학생") {
  const [guest] = await db
    .insert(schema.guests)
    .values({
      classId,
      name,
      mobilePhone: "",
      affiliation: "",
      grade: "",
      loginId: randomUUID(),
      password: "local-test",
    })
    .returning();
  const [wallet] = await db
    .insert(schema.wallets)
    .values({ guestId: guest.id, balance: "100000" })
    .returning();
  await createSession({
    id: guest.id,
    classId,
    name: guest.name,
    loginId: guest.loginId,
  });
  return { guest, wallet };
}
it("materializes the same ten-day path for everyone, with bounded easy mode", () => {
  const stocks = [
    {
      stockId: "a",
      name: "A",
      exposure: "sensitive" as const,
      initialPrice: 10000,
    },
    {
      stockId: "b",
      name: "B",
      exposure: "defensive" as const,
      initialPrice: 10000,
    },
  ];
  const normal = buildCrisisScenario(stocks, "normal"),
    easy = buildCrisisScenario(stocks, "easy");
  expect(buildCrisisScenario(stocks, "normal")).toEqual(normal);
  expect(normal.days[3].prices.map((p) => p.price)).toEqual([7300, 9600]);
  expect(easy.days[3].prices[0].price).toBeGreaterThan(
    normal.days[3].prices[0].price,
  );
  expect(() => buildCrisisScenario([stocks[0], stocks[0]], "normal")).toThrow();
  expect(() =>
    buildCrisisScenario(
      stocks.map((s) => ({ ...s, exposure: "sensitive" })),
      "normal",
    ),
  ).toThrow();
  const view = studentMarketView(normal, 3, "active", []);
  expect(view.history.map((h) => h.day)).toEqual([1, 2]);
  expect(JSON.stringify(view)).not.toContain(normal.days[3].news);
  expect(JSON.stringify(view)).not.toContain(normal.days[2].explanation);
  expect(JSON.stringify(view)).not.toContain("7300");
});
it("configures atomically and retries without duplicate prices or news", async () => {
  const f = await fixture();
  await configureMarketScenario(f.config);
  expect(
    await db
      .select()
      .from(schema.classStockPrices)
      .where(eq(schema.classStockPrices.classId, f.course.id)),
  ).toHaveLength(20);
  expect(
    await db
      .select()
      .from(schema.news)
      .where(eq(schema.news.classId, f.course.id)),
  ).toHaveLength(10);
  expect(
    (
      await db.query.classes.findFirst({
        where: eq(schema.classes.id, f.course.id),
      })
    ).totalDays,
  ).toBe(10);
});
it("leaves basic mode and existing class data intact", async () => {
  const f = await fixture(false);
  await studentFor(f.course.id);
  expect(await getStudentMarketScenario()).toBeNull();
  await createStockPrice({
    classId: f.course.id,
    stockId: f.stocks[0].id,
    day: 1,
    price: "20000",
  });
  await expect(configureMarketScenario(f.config)).rejects.toThrow(
    "기존 데이터",
  );
  expect(
    await db.query.classMarketScenarios.findFirst({
      where: eq(schema.classMarketScenarios.classId, f.course.id),
    }),
  ).toBeUndefined();
  expect(
    (
      await db.query.classStockPrices.findFirst({
        where: eq(schema.classStockPrices.classId, f.course.id),
      })
    ).price,
  ).toBe("20000");
  await updateClassCurrentDay(f.course.id, 2);
});
it("rejects foreign classes, foreign stocks, and invalid settings without partial writes", async () => {
  const f = await fixture(false);
  await expect(
    configureMarketScenario({
      ...f.config,
      stocks: [
        f.config.stocks[0],
        { ...f.config.stocks[1], stockId: randomUUID() },
      ],
    }),
  ).rejects.toThrow();
  await db
    .update(schema.classes)
    .set({ createdBy: randomUUID() })
    .where(eq(schema.classes.id, f.course.id));
  await expect(configureMarketScenario(f.config)).rejects.toThrow("접근");
  await expect(getMarketScenarioAdmin(f.course.id)).rejects.toThrow("권한");
  expect(
    await db
      .select()
      .from(schema.classStockPrices)
      .where(eq(schema.classStockPrices.classId, f.course.id)),
  ).toHaveLength(0);
});
it("protects scenario prices, news and progression from alternative edit paths", async () => {
  const f = await fixture();
  const price = await db.query.classStockPrices.findFirst({
    where: eq(schema.classStockPrices.classId, f.course.id),
  });
  const article = await db.query.news.findFirst({
    where: eq(schema.news.classId, f.course.id),
  });
  await expect(
    createStockPrice({
      classId: f.course.id,
      stockId: f.stocks[0].id,
      day: 1,
      price: "1",
    }),
  ).rejects.toThrow("확정");
  await expect(updateStockPrice({ ...price, price: "1" })).rejects.toThrow(
    "확정",
  );
  await expect(deleteStockPrice(price.id)).rejects.toThrow("확정");
  await expect(
    createNews({
      classId: f.course.id,
      day: 1,
      title: "변경",
      content: "변경",
      relatedStockIds: [],
    }),
  ).rejects.toThrow("확정");
  await expect(deleteNews(article.id)).rejects.toThrow("확정");
  await expect(
    createGameDay({
      classId: f.course.id,
      day: 1,
      stocks: [],
      news: [{ title: "변경", content: "변경" }],
    }),
  ).rejects.toThrow("확정");
  await expect(updateClassCurrentDay(f.course.id, 5)).rejects.toThrow("Day +1");
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: "변경",
    totalDays: 9,
    clientId: f.course.clientId,
    managerId: f.course.managerId,
  }))
    form.set(key, String(value));
  expect((await updateClass(f.course.id, form)).error).toBeDefined();
});
it("records only own current-day reasons, preserves them after advancement and hides future news", async () => {
  const f = await fixture();
  const { guest } = await studentFor(f.course.id);
  await expect(
    saveMarketDecision({ day: 1, reason: "cash", note: "현금" }),
  ).rejects.toThrow("진행 중");
  await db
    .update(schema.classes)
    .set({ status: "active" })
    .where(eq(schema.classes.id, f.course.id));
  await saveMarketDecision({
    day: 1,
    reason: "cash",
    note: "현금을 남겨 두기",
  });
  await saveMarketDecision({ day: 1, reason: "spread", note: "위험 나누기" });
  expect((await getStudentMarketScenario()).decision.reason).toBe("spread");
  expect(await getNewsByDay(4)).toEqual([]);
  expect((await getStockHistory(f.stocks[0].id)).priceHistory).toHaveLength(1);
  await expect(
    saveMarketDecision({ day: 1, reason: "cash", note: "x".repeat(501) }),
  ).rejects.toThrow();
  expect((await incrementDayAndPayAllowance(f.course.id, 1)).success).toBe(
    true,
  );
  expect((await incrementDayAndPayAllowance(f.course.id, 1)).success).toBe(
    false,
  );
  await expect(
    saveMarketDecision({ day: 1, reason: "cash", note: "뒤늦게 변경" }),
  ).rejects.toThrow("Day가 바뀌");
  expect((await getStudentMarketScenario()).history[0].decision.reason).toBe(
    "spread",
  );
  await studentFor(f.course.id, "다른 학생");
  expect((await getStudentMarketScenario()).history[0].decision).toBeNull();
  const teacher = await getMarketScenarioAdmin(f.course.id);
  expect(teacher.decisions).toHaveLength(1);
  expect(
    await db
      .select()
      .from(schema.marketEventDecisions)
      .where(eq(schema.marketEventDecisions.guestId, guest.id)),
  ).toHaveLength(1);
});
it("uses materialized event prices for trading and stops trades and reasons on the final day", async () => {
  const f = await fixture();
  const { wallet } = await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active", currentDay: 4 })
    .where(eq(schema.classes.id, f.course.id));
  expect((await buyStock(f.stocks[0].id, 1, "100", 4)).success).toBe(false);
  expect((await buyStock(f.stocks[0].id, 1.5, "7300", 4)).success).toBe(false);
  expect((await buyStock(f.stocks[0].id, 2, "7300", 4)).success).toBe(true);
  expect((await sellStock(f.stocks[0].id, 1, "7300", 4)).success).toBe(true);
  expect(
    (
      await db.query.wallets.findFirst({
        where: eq(schema.wallets.id, wallet.id),
      })
    ).balance,
  ).toBe("92700.00");
  expect((await buyStock(f.stocks[0].id, 1, "7300", 3)).dayMismatch).toBe(true);
  await db
    .update(schema.classes)
    .set({ currentDay: 10 })
    .where(eq(schema.classes.id, f.course.id));
  expect((await buyStock(f.stocks[0].id, 1, "8600", 10)).success).toBe(false);
  expect((await incrementDayAndPayAllowance(f.course.id, 10)).success).toBe(
    false,
  );
  await expect(
    saveMarketDecision({ day: 5, reason: "wait", note: "" }),
  ).rejects.toThrow();
  const final = await getStudentMarketScenario();
  expect(final.canDecide).toBe(false);
  expect(final.history).toHaveLength(9);
});

it("keeps day 9 writable, ends day 10, and preserves stored six-day boundaries", async () => {
  const f = await fixture();
  await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active", currentDay: 9 })
    .where(eq(schema.classes.id, f.course.id));
  expect((await updateClassStatus(f.course.id, "ended")).success).toBe(false);
  await saveMarketDecision({ day: 9, reason: "wait", note: "마지막 판단" });
  expect((await getStudentMarketScenario()).canDecide).toBe(true);
  expect((await buyStock(f.stocks[0].id, 1, "8800", 9)).success).toBe(true);
  expect((await incrementDayAndPayAllowance(f.course.id, 9)).success).toBe(
    true,
  );
  await expect(
    saveMarketDecision({ day: 10, reason: "wait", note: "" }),
  ).rejects.toThrow("마지막 Day");
  expect((await getStudentMarketScenario()).history).toHaveLength(9);
  const stored = await db.query.classMarketScenarios.findFirst({
    where: eq(schema.classMarketScenarios.classId, f.course.id),
  });
  const legacy = { ...stored.scenario, days: stored.scenario.days.slice(0, 6) };
  await db
    .update(schema.classMarketScenarios)
    .set({ scenario: legacy })
    .where(eq(schema.classMarketScenarios.classId, f.course.id));
  await db
    .update(schema.classes)
    .set({ currentDay: 6, totalDays: 6 })
    .where(eq(schema.classes.id, f.course.id));
  const view = await getStudentMarketScenario();
  expect(view.totalDays).toBe(6);
  expect(view.canDecide).toBe(false);
  expect(view.history).toHaveLength(5);
  await expect(
    saveMarketDecision({ day: 6, reason: "wait", note: "" }),
  ).rejects.toThrow("마지막 Day");
  expect((await buyStock(f.stocks[0].id, 1, "7000", 6)).success).toBe(false);
  expect((await incrementDayAndPayAllowance(f.course.id, 6)).success).toBe(
    false,
  );
  await configureMarketScenario(f.config);
  expect(
    (await getMarketScenarioAdmin(f.course.id)).scenario.days,
  ).toHaveLength(6);
  expect((await updateClassStatus(f.course.id, "ended")).success).toBe(true);
});

it("adds hard information and cross-stock reversals while keeping easy unchanged", () => {
  const stocks = ["sensitive", "balanced", "defensive"].map((exposure, i) => ({
    stockId: String(i),
    name: "가상 " + i,
    exposure: exposure as "sensitive" | "balanced" | "defensive",
    initialPrice: 10000,
  }));
  const normal = buildCrisisScenario(stocks, "normal"),
    easy = buildCrisisScenario(stocks, "easy"),
    hard = buildCrisisScenario(stocks, "hard");
  const easyExpected = [
    [100, 104, 98, 73, 79, 70, 74, 82, 88, 86],
    [100, 102, 100, 84, 89, 83, 87, 91, 94, 95],
    [100, 101, 102, 94, 95, 93, 95, 97, 99, 98],
  ];
  const expected = [
    [100, 104, 98, 73, 82, 75, 80, 84, 88, 86],
    [100, 102, 100, 84, 90, 85, 89, 92, 94, 95],
    [100, 101, 102, 96, 98, 95, 97, 98, 99, 98],
  ];
  for (let i = 0; i < 3; i++) {
    expect(normal.days.map((d) => d.prices[i].price)).toEqual(
      expected[i].map((p) => p * 100),
    );
    expect(easy.days.map((d) => d.prices[i].price)).toEqual(
      easyExpected[i].map((p) => (100 + (p - 100) * 0.5) * 100),
    );
  }
  expect(hard.days).toHaveLength(10);
  expect(buildCrisisScenario(stocks, "hard")).toEqual(hard);
  expect(hard.days[4].prices[0].price).toBeGreaterThan(
    hard.days[3].prices[0].price,
  );
  expect(hard.days[4].prices[2].price).toBeLessThan(
    hard.days[3].prices[2].price,
  );
  expect(hard.days[5].prices[0].price).toBeLessThan(
    hard.days[4].prices[0].price,
  );
  expect(hard.days[5].prices[2].price).toBeGreaterThan(
    hard.days[4].prices[2].price,
  );
  hard.days.forEach((d, i) => {
    expect(d.news).not.toBe(normal.days[i].news);
    expect(
      d.prices.every((p) => Number.isSafeInteger(p.price) && p.price > 0),
    ).toBe(true);
  });
  const view = studentMarketView(hard, 5, "active", []);
  expect(view.history).toHaveLength(4);
  expect(JSON.stringify(view)).not.toContain(hard.days[5].news);
  expect(JSON.stringify(view)).not.toContain(hard.days[4].explanation);
});
it("persists hard scenarios while retaining normal base rules and trading actual hard prices", async () => {
  const f = await fixture(false);
  await configureMarketScenario({ ...f.config, difficulty: "hard" });
  const teacher = await getMarketScenarioAdmin(f.course.id);
  expect(teacher.scenario.difficulty).toBe("hard");
  expect(teacher.scenario.days).toHaveLength(10);
  const course = await db.query.classes.findFirst({
    where: eq(schema.classes.id, f.course.id),
  });
  expect(course.difficulty).toBe("normal");
  await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active", currentDay: 4 })
    .where(eq(schema.classes.id, f.course.id));
  expect((await buyStock(f.stocks[0].id, 1, "7300", 4)).success).toBe(false);
  expect((await buyStock(f.stocks[0].id, 1, "5900", 4)).success).toBe(true);
  await saveMarketDecision({
    day: 4,
    reason: "wait",
    note: "상반된 정보를 더 살펴봅니다",
  });
  expect((await incrementDayAndPayAllowance(f.course.id, 4)).success).toBe(
    true,
  );
  expect((await getStudentMarketScenario()).history[3].decision.note).toContain(
    "상반된",
  );
});

it("prepares three fictional defaults without stock input and retries without duplicates", async () => {
  const f = await fixture(false);
  const before = await db.select().from(schema.stocks);
  await configureMarketScenario({ classId: f.course.id, difficulty: "hard" });
  const first = await getMarketScenarioAdmin(f.course.id);
  expect(first.scenario.stocks.map((s) => s.name)).toEqual([
    "새싹테크",
    "든든산업",
    "온기생활",
  ]);
  expect(first.scenario.stocks.map((s) => s.exposure)).toEqual([
    "sensitive",
    "balanced",
    "defensive",
  ]);
  expect(first.scenario.stocks.every((s) => s.initialPrice === 10000)).toBe(
    true,
  );
  expect(first.scenario.difficulty).toBe("hard");
  await configureMarketScenario({ classId: f.course.id, difficulty: "hard" });
  expect((await db.select().from(schema.stocks)).length).toBe(
    before.length + 3,
  );
  expect((await getMarketScenarioAdmin(f.course.id)).scenario).toEqual(
    first.scenario,
  );
  expect(
    await db
      .select()
      .from(schema.classStockPrices)
      .where(eq(schema.classStockPrices.classId, f.course.id)),
  ).toHaveLength(30);
  await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active" })
    .where(eq(schema.classes.id, f.course.id));
  expect(
    (await buyStock(first.scenario.stocks[0].stockId, 1, "10000", 1)).success,
  ).toBe(true);
});
it("does not create default stocks for a forbidden or nonempty class", async () => {
  const f = await fixture(false);
  await studentFor(f.course.id);
  const before = await db.select().from(schema.stocks);
  await expect(
    configureMarketScenario({ classId: f.course.id, difficulty: "normal" }),
  ).rejects.toThrow("기존 데이터");
  await db
    .update(schema.classes)
    .set({ createdBy: randomUUID() })
    .where(eq(schema.classes.id, f.course.id));
  await expect(
    configureMarketScenario({ classId: f.course.id, difficulty: "normal" }),
  ).rejects.toThrow("접근");
  expect(await db.select().from(schema.stocks)).toEqual(before);
});
it("warns before advancing and freezes own portfolio separately from allowance", async () => {
  const f = await fixture();
  const second = await studentFor(f.course.id, "다른 학생");
  const first = await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active" })
    .where(eq(schema.classes.id, f.course.id));
  expect((await buyStock(f.stocks[0].id, 2, "10000", 1)).success).toBe(true);
  await saveMarketDecision({ day: 1, reason: "maintain", note: "" });
  expect((await getMarketScenarioAdmin(f.course.id)).participation).toEqual({
    total: 2,
    completed: 1,
    missing: 1,
  });
  const blocked = await incrementDayAndPayAllowance(f.course.id, 1);
  expect(blocked).toMatchObject({
    success: false,
    needsConfirmation: true,
    missingCount: 1,
  });
  expect(
    (
      await db.query.classes.findFirst({
        where: eq(schema.classes.id, f.course.id),
      })
    ).currentDay,
  ).toBe(1);
  expect(
    await db
      .select()
      .from(schema.marketPortfolioReviews)
      .where(eq(schema.marketPortfolioReviews.classId, f.course.id)),
  ).toHaveLength(0);
  expect(
    (
      await db.query.wallets.findFirst({
        where: eq(schema.wallets.id, first.wallet.id),
      })
    ).balance,
  ).toBe("80000.00");
  expect(
    (await incrementDayAndPayAllowance(f.course.id, 1, true)).success,
  ).toBe(true);
  const review = (await getStudentMarketScenario()).history[0].portfolio;
  expect(review).toMatchObject({
    before: 100000,
    after: 100800,
    cash: 80000,
    marketChange: 800,
    allowance: 100000,
  });
  expect(review.allocation).toEqual([
    { name: "현금", value: 80000, percent: 80 },
    { name: f.stocks[0].name, value: 20000, percent: 20 },
  ]);
  expect(
    (
      await db.query.wallets.findFirst({
        where: eq(schema.wallets.id, first.wallet.id),
      })
    ).balance,
  ).toBe("180000.00");
  expect((await sellStock(f.stocks[0].id, 1, "10400", 2)).success).toBe(true);
  expect((await getStudentMarketScenario()).history[0].portfolio).toEqual(
    review,
  );
  await saveMarketDecision({ day: 2, reason: "other", note: "다른 관점" });
  expect((await getStudentMarketScenario()).decision.reason).toBe("other");
  expect(
    (await incrementDayAndPayAllowance(f.course.id, 1, true)).success,
  ).toBe(false);
  expect(
    await db
      .select()
      .from(schema.marketPortfolioReviews)
      .where(eq(schema.marketPortfolioReviews.classId, f.course.id)),
  ).toHaveLength(2);
  await createSession({
    id: second.guest.id,
    classId: f.course.id,
    name: second.guest.name,
    loginId: second.guest.loginId,
  });
  expect((await getStudentMarketScenario()).history[0].portfolio).toMatchObject(
    { before: 100000, after: 100000, marketChange: 0 },
  );
  expect((await getStudentMarketScenario()).history[0].decision).toBeNull();
});
it("does not invent portfolio history for an existing past Day", async () => {
  const f = await fixture();
  await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active", currentDay: 3 })
    .where(eq(schema.classes.id, f.course.id));
  expect(
    (await getStudentMarketScenario()).history.map((h) => h.portfolio),
  ).toEqual([null, null]);
});
it("creates an event class with its default scenario in one action and preserves basic creation", async () => {
  const f = await fixture(false);
  const data = new FormData();
  for (const [key, value] of Object.entries({
    name: "통합 생성",
    clientId: f.course.clientId,
    managerId: f.course.managerId,
    programType: "stock_game",
    totalDays: "8",
    difficulty: "normal",
    eventMode: "crisis",
    eventDifficulty: "hard",
  }))
    data.set(key, String(value));
  const result = await createClass(data);
  expect(result.error).toBeUndefined();
  const created = await getMarketScenarioAdmin(result.data.id);
  expect(created.scenario.difficulty).toBe("hard");
  expect(created.scenario.days).toHaveLength(10);
  expect(created.scenario.stocks).toHaveLength(3);
  data.set("eventMode", "basic");
  const basic = await createClass(data);
  expect((await getMarketScenarioAdmin(basic.data.id)).scenario).toBeNull();
  expect(basic.data.totalDays).toBe(8);
});
it("rolls back a class if preparing the event fails", async () => {
  const f = await fixture(false);
  const before = await db.select().from(schema.classes);
  await engine.exec(
    `CREATE FUNCTION reject_test_news() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'isolated failure'; END; $$ LANGUAGE plpgsql; CREATE TRIGGER reject_test_news BEFORE INSERT ON news FOR EACH ROW EXECUTE FUNCTION reject_test_news();`,
  );
  try {
    const data = new FormData();
    for (const [key, value] of Object.entries({
      name: "롤백 생성",
      clientId: f.course.clientId,
      managerId: f.course.managerId,
      programType: "stock_game",
      totalDays: "10",
      difficulty: "normal",
      eventMode: "crisis",
    }))
      data.set(key, String(value));
    expect((await createClass(data)).error._form).toBeDefined();
    expect((await db.select().from(schema.classes)).length).toBe(before.length);
  } finally {
    await engine.exec(
      "DROP TRIGGER reject_test_news ON news; DROP FUNCTION reject_test_news();",
    );
  }
});
it("rolls back Day and allowance when batch portfolio persistence fails", async () => {
  const f = await fixture();
  const { wallet } = await studentFor(f.course.id);
  await db
    .update(schema.classes)
    .set({ status: "active" })
    .where(eq(schema.classes.id, f.course.id));
  await engine.exec(
    `CREATE FUNCTION reject_test_review() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'isolated failure'; END; $$ LANGUAGE plpgsql; CREATE TRIGGER reject_test_review BEFORE INSERT ON market_portfolio_reviews FOR EACH ROW EXECUTE FUNCTION reject_test_review();`,
  );
  try {
    expect(
      (await incrementDayAndPayAllowance(f.course.id, 1, true)).success,
    ).toBe(false);
    expect(
      (
        await db.query.classes.findFirst({
          where: eq(schema.classes.id, f.course.id),
        })
      ).currentDay,
    ).toBe(1);
    expect(
      (
        await db.query.wallets.findFirst({
          where: eq(schema.wallets.id, wallet.id),
        })
      ).balance,
    ).toBe("100000");
  } finally {
    await engine.exec(
      "DROP TRIGGER reject_test_review ON market_portfolio_reviews; DROP FUNCTION reject_test_review();",
    );
  }
  expect(
    (await incrementDayAndPayAllowance(f.course.id, 1, true)).success,
  ).toBe(true);
});

it("publishes only the configured companies and explains their stored price movement", async () => {
  const f = await fixture();
  const scenario = (await getMarketScenarioAdmin(f.course.id)).scenario!;
  const bulletins = await db.select().from(schema.news).where(eq(schema.news.classId, f.course.id));
  for (const [i, day] of scenario.days.entries()) {
    expect(bulletins.find(n => n.day === day.day)?.content).toBe(day.news);
    expect(day.news + day.explanation).not.toContain("균형형");
    for (const [j, stock] of scenario.stocks.entries()) {
      expect(day.news).toContain(stock.name);
      if (i + 1 < scenario.days.length) {
        expect(day.explanation).toContain(stock.name);
        expect(day.explanation).toContain(scenario.days[i + 1]!.prices[j]!.price.toLocaleString("ko-KR"));
      }
    }
  }
});

it("limits management to the configured event stocks even when the teacher owns other stocks", async () => {
  const basic = await fixture(false);
  const event = await fixture();
  const data = await getGameManagementData({selectedClassId:event.course.id,selectedDay:2});
  expect(data.eventMode).toBe(true);
  const ids = (rows: {id:string}[]) => rows.map(row=>row.id).sort();
  expect(ids(data.stocks)).toEqual(ids(event.stocks));
  const other = await getGameManagementData({selectedClassId: basic.course.id});
  expect(ids(other.stocks)).toEqual(expect.arrayContaining(ids(basic.stocks)));
  const selected = basic.stocks[0].id;
  await db.update(schema.classes).set({selectedStockIds:[selected]}).where(eq(schema.classes.id,basic.course.id));
  const scoped = await getGameManagementData({selectedClassId:basic.course.id});
  expect(ids(scoped.stocks)).toEqual([selected]);
});

it("uses the configured final day even without a full price history and scopes survey completion",async()=>{
  const {course} = await fixture(false);
  const {guest}=await studentFor(course.id);
  expect(await getGameProgress()).toMatchObject({currentDay:1,totalDays:8});
  expect(await getStocksForInvest()).toMatchObject({currentDay:1,totalDays:8});
  await db.update(schema.classes).set({currentDay:8}).where(eq(schema.classes.id,course.id));
  await db.insert(schema.surveys).values({classId:course.id,guestId:guest.id,rating:8});
  expect((await getGameProgress()).completionKey).toBeUndefined();
  const other=await studentFor(course.id,"다른 학생");
  expect((await getGameProgress()).completionKey).toBe(course.id+":"+other.guest.id);
});
