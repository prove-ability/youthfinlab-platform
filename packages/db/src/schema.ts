/**
 * @file 관리자·교육 게임 공통 데이터 모델.
 * @remarks 사용처 확인: 2026-11-29. 직접 및 @repo/db 재수출 경유 사용: admin, stock-sim, finance-sim. homepage 미사용. 테이블별 사용 앱은 다르며 파일 단위 소비자 표기임.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import type { CrisisScenario, DecisionReason, PortfolioReview } from "./market-scenario";
import type { EquippedCosmetics } from "../../utils/src/metaverse/types";
import type { FinplayProgram } from "../../utils/src/metaverse/program";
import {
  pgTable,
  index,
  uniqueIndex,
  text,
  uuid,
  timestamp,
  integer,
  jsonb,
  numeric,
  pgEnum,
  boolean,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const transactionTypeEnum = pgEnum("transaction_type", [
  "deposit", // 입금
  "withdrawal", // 출금
]);
export const transactionSubTypeEnum = pgEnum("transaction_sub_type", [
  "buy", // 매수
  "sell", // 매도
  "benefit", // 지원금
]);
export const countryCodeEnum = pgEnum("country_code", ["KR", "US", "JP", "CN"]);
export const classStatusEnum = pgEnum("class_status", [
  "setting", // 설정중
  "active", // 진행중
  "ended", // 종료
]);
export const loginMethodEnum = pgEnum("login_method", [
  "account", // 계정 기반 로그인
  "qr", // QR 코드 로그인
]);
export const programTypeEnum = pgEnum("program_type", [
  "stock_game", // 주식 투자 게임
  "finance_sim", // 재무 시뮬레이션
  "metaverse", // 용돈 교육 메타버스
]);
export const difficultyEnum = pgEnum("difficulty", [
  "normal", // 보통 (중학생 이상)
  "easy", // 쉬움 (초등학교 저학년)
]);

export const guests = pgTable("guests", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
  nickname: text("nickname"),
  name: text("name").notNull(),
  mobilePhone: text("mobile_phone").notNull(),
  affiliation: text("affiliation").notNull(),
  grade: text("grade").notNull(),
  classId: uuid("class_id")
    .references((): AnyPgColumn => classes.id)
    .notNull(),
  loginId: text("login_id").notNull(),
  password: text("password").notNull(),
});

export const classes = pgTable("classes", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  totalDays: integer("total_days").notNull(),
  currentDay: integer("current_day").notNull().default(1),
  status: classStatusEnum("status").default("setting").notNull(),
  loginMethod: loginMethodEnum("login_method").default("account").notNull(),
  programType: programTypeEnum("program_type").default("stock_game").notNull(),
  metaverseProgram: jsonb("metaverse_program").$type<FinplayProgram>(),
  difficulty: difficultyEnum("difficulty").default("normal").notNull(),
  selectedStockIds: uuid("selected_stock_ids").array(),
  qrToken: text("qr_token"),
  qrExpiresAt: timestamp("qr_expires_at", { withTimezone: true }),
  createdBy: uuid("created_by").notNull(),
  clientId: uuid("client_id")
    .references((): AnyPgColumn => clients.id)
    .notNull(),
  managerId: uuid("manager_id")
    .references((): AnyPgColumn => managers.id)
    .notNull(),
});

export const gameDataGenerations = pgTable("game_data_generations", {
  classId: uuid("class_id")
    .primaryKey()
    .references(() => classes.id, { onDelete: "cascade" }),
});

export const news = pgTable("news", {
  id: uuid("id").primaryKey().defaultRandom(),
  day: integer("day").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  relatedStockIds: jsonb("related_stock_ids").$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
  createdBy: uuid("created_by").notNull(),
  classId: uuid("class_id")
    .references((): AnyPgColumn => classes.id)
    .notNull(),
});

export const stocks = pgTable("stocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
  name: text("name").notNull(),
  industrySector: text("industry_sector").notNull(),
  remarks: text("remarks"),
  marketCountryCode: countryCodeEnum("market_country_code").notNull(),
  createdBy: uuid("created_by").notNull(),
});

export const classStockPrices = pgTable("class_stock_prices", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id")
    .references((): AnyPgColumn => classes.id)
    .notNull(),
  stockId: uuid("stock_id")
    .references((): AnyPgColumn => stocks.id)
    .notNull(),
  day: integer("day").notNull(),
  price: numeric("price").notNull(),
  newsId: uuid("news_id").references((): AnyPgColumn => news.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const wallets = pgTable("wallets", {
  id: uuid("id").primaryKey().defaultRandom(),
  guestId: uuid("guest_id")
    .references((): AnyPgColumn => guests.id)
    .notNull()
    .unique(),
  balance: numeric("balance").default("0").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const transactions = pgTable("transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  walletId: uuid("wallet_id")
    .references((): AnyPgColumn => wallets.id)
    .notNull(),
  stockId: uuid("stock_id").references((): AnyPgColumn => stocks.id),
  type: transactionTypeEnum("type").notNull(),
  subType: transactionSubTypeEnum("sub_type").notNull(),
  quantity: integer("quantity").notNull(),
  price: numeric("price").notNull(),
  day: integer("day").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  classId: uuid("class_id").references((): AnyPgColumn => classes.id),
});

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by").notNull(),
});

export const managers = pgTable("managers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  mobilePhone: text("mobile_phone"),
  email: text("email"),
  clientId: uuid("client_id").references((): AnyPgColumn => clients.id, {
    onDelete: "cascade",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
  createdBy: uuid("created_by").notNull(),
});

// Relations
export const guestsRelations = relations(guests, ({ one, many }) => ({
  class: one(classes, {
    fields: [guests.classId],
    references: [classes.id],
  }),
  wallet: one(wallets, {
    fields: [guests.id],
    references: [wallets.guestId],
  }),
  holdings: many(holdings),
}));

export const walletsRelations = relations(wallets, ({ one }) => ({
  guest: one(guests, {
    fields: [wallets.guestId],
    references: [guests.id],
  }),
}));

export const classesRelations = relations(classes, ({ one }) => ({
  client: one(clients, {
    fields: [classes.clientId],
    references: [clients.id],
  }),
  manager: one(managers, {
    fields: [classes.managerId],
    references: [managers.id],
  }),
}));

export const clientsRelations = relations(clients, ({ many }) => ({
  managers: many(managers),
}));

export const managersRelations = relations(managers, ({ one }) => ({
  client: one(clients, {
    fields: [managers.clientId],
    references: [clients.id],
  }),
}));

export const holdings = pgTable("holdings", {
  id: uuid("id").primaryKey().defaultRandom(),
  guestId: uuid("guest_id").references((): AnyPgColumn => guests.id),
  classId: uuid("class_id").references((): AnyPgColumn => classes.id),
  stockId: uuid("stock_id").references((): AnyPgColumn => stocks.id),
  quantity: integer("quantity").notNull(),
  averagePurchasePrice: numeric("average_purchase_price").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const holdingsRelations = relations(holdings, ({ one }) => ({
  guest: one(guests, {
    fields: [holdings.guestId],
    references: [guests.id],
  }),
  stock: one(stocks, {
    fields: [holdings.stockId],
    references: [stocks.id],
  }),
}));

export const surveys = pgTable("surveys", {
  id: uuid("id").primaryKey().defaultRandom(),
  guestId: uuid("guest_id").references((): AnyPgColumn => guests.id, {
    onDelete: "set null",
  }),
  classId: uuid("class_id")
    .references((): AnyPgColumn => classes.id, { onDelete: "cascade" })
    .notNull(),
  rating: integer("rating").notNull(),
  feedback: text("feedback"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const surveysRelations = relations(surveys, ({ one }) => ({
  guest: one(guests, {
    fields: [surveys.guestId],
    references: [guests.id],
  }),
  class: one(classes, {
    fields: [surveys.classId],
    references: [classes.id],
  }),
}));

// ================================
// 재무 시뮬레이션 테이블
// ================================

export const financeSimulations = pgTable("finance_simulations", {
  id: uuid("id").primaryKey().defaultRandom(),
  guestId: uuid("guest_id")
    .references((): AnyPgColumn => guests.id, { onDelete: "cascade" })
    .notNull(),
  classId: uuid("class_id")
    .references((): AnyPgColumn => classes.id, { onDelete: "cascade" })
    .notNull(),
  currentStep: integer("current_step").notNull().default(1),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const financeProfiles = pgTable("finance_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  simulationId: uuid("simulation_id")
    .references((): AnyPgColumn => financeSimulations.id, {
      onDelete: "cascade",
    })
    .notNull(),
  age: integer("age").notNull(),
  currentStatus: text("current_status").notNull(), // employed, freelancer, job_seeker, on_leave
  monthlyIncome: numeric("monthly_income").notNull(),
  monthlyFixedExpenses: numeric("monthly_fixed_expenses").notNull(),
  cashAssets: numeric("cash_assets").notNull(),
  investmentAssets: numeric("investment_assets"),
  hasDebt: boolean("has_debt").notNull().default(false),
  totalDebtAmount: numeric("total_debt_amount"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const savingsInvestmentResults = pgTable("savings_investment_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  simulationId: uuid("simulation_id")
    .references((): AnyPgColumn => financeSimulations.id, {
      onDelete: "cascade",
    })
    .notNull(),
  monthlyAmount: numeric("monthly_amount").notNull(),
  periodYears: integer("period_years").notNull(),
  savingsRatio: integer("savings_ratio").notNull(),
  investmentRatio: integer("investment_ratio").notNull(),
  investmentReturnRate: numeric("investment_return_rate").notNull(),
  totalDeposited: numeric("total_deposited").notNull(),
  finalSavingsAmount: numeric("final_savings_amount").notNull(),
  finalInvestmentAmount: numeric("final_investment_amount").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pensionResults = pgTable("pension_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  simulationId: uuid("simulation_id")
    .references((): AnyPgColumn => financeSimulations.id, {
      onDelete: "cascade",
    })
    .notNull(),
  currentAge: integer("current_age").notNull(),
  startTiming: text("start_timing").notNull(), // now, 5years, 10years
  monthlyContribution: numeric("monthly_contribution").notNull(),
  retirementAge: integer("retirement_age").notNull(),
  totalContributed: numeric("total_contributed").notNull(),
  estimatedAssetAtRetirement: numeric(
    "estimated_asset_at_retirement",
  ).notNull(),
  estimatedMonthlyPension: numeric("estimated_monthly_pension").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const investmentTendencies = pgTable("investment_tendencies", {
  id: uuid("id").primaryKey().defaultRandom(),
  simulationId: uuid("simulation_id")
    .references((): AnyPgColumn => financeSimulations.id, {
      onDelete: "cascade",
    })
    .notNull(),
  answers: jsonb("answers").$type<Record<string, number>>().notNull(),
  totalScore: integer("total_score").notNull(),
  tendencyType: text("tendency_type").notNull(), // 안정형, 안정추구형, 위험중립형, 적극투자형, 공격투자형
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 재무 시뮬레이션 Relations
export const financeSimulationsRelations = relations(
  financeSimulations,
  ({ one }) => ({
    guest: one(guests, {
      fields: [financeSimulations.guestId],
      references: [guests.id],
    }),
    class: one(classes, {
      fields: [financeSimulations.classId],
      references: [classes.id],
    }),
    profile: one(financeProfiles, {
      fields: [financeSimulations.id],
      references: [financeProfiles.simulationId],
    }),
    savingsInvestmentResult: one(savingsInvestmentResults, {
      fields: [financeSimulations.id],
      references: [savingsInvestmentResults.simulationId],
    }),
    pensionResult: one(pensionResults, {
      fields: [financeSimulations.id],
      references: [pensionResults.simulationId],
    }),
    investmentTendency: one(investmentTendencies, {
      fields: [financeSimulations.id],
      references: [investmentTendencies.simulationId],
    }),
  }),
);

export const financeProfilesRelations = relations(
  financeProfiles,
  ({ one }) => ({
    simulation: one(financeSimulations, {
      fields: [financeProfiles.simulationId],
      references: [financeSimulations.id],
    }),
  }),
);

export const savingsInvestmentResultsRelations = relations(
  savingsInvestmentResults,
  ({ one }) => ({
    simulation: one(financeSimulations, {
      fields: [savingsInvestmentResults.simulationId],
      references: [financeSimulations.id],
    }),
  }),
);

export const pensionResultsRelations = relations(pensionResults, ({ one }) => ({
  simulation: one(financeSimulations, {
    fields: [pensionResults.simulationId],
    references: [financeSimulations.id],
  }),
}));

export const investmentTendenciesRelations = relations(
  investmentTendencies,
  ({ one }) => ({
    simulation: one(financeSimulations, {
      fields: [investmentTendencies.simulationId],
      references: [financeSimulations.id],
    }),
  }),
);

// Optional mode: existing classes have no row and retain their basic behavior.
export const classMarketScenarios = pgTable("class_market_scenarios", {
  classId: uuid("class_id").primaryKey().references(() => classes.id, { onDelete: "cascade" }),
  scenario: jsonb("scenario").$type<CrisisScenario>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
export const marketEventDecisions = pgTable("market_event_decisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  guestId: uuid("guest_id").notNull().references(() => guests.id, { onDelete: "cascade" }),
  day: integer("day").notNull(),
  reason: text("reason").$type<DecisionReason>().notNull(),
  note: text("note").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, table => [uniqueIndex("market_decision_guest_day").on(table.classId, table.guestId, table.day)]);

export const marketPortfolioReviews = pgTable("market_portfolio_reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").notNull().references(() => classes.id, {onDelete:"cascade"}),
  guestId: uuid("guest_id").notNull().references(() => guests.id, {onDelete:"cascade"}),
  day: integer("day").notNull(),
  snapshot: jsonb("snapshot").$type<PortfolioReview>().notNull(),
  createdAt: timestamp("created_at", {withTimezone:true}).defaultNow().notNull(),
}, table => [uniqueIndex("market_portfolio_guest_day").on(table.classId,table.guestId,table.day)]);

// ================================
// 용돈 교육 메타버스 (YouthFin Town) 테이블
// ================================

export const metaverseGradeTrackEnum = pgEnum("metaverse_grade_track", [
  "elementary",
  "middle",
  "high",
]);

export const metaverseQuizTypeEnum = pgEnum("metaverse_quiz_type", [
  "ox",
  "short",
]);

export const metaverseQuizCategoryEnum = pgEnum("metaverse_quiz_category", [
  "allowance",
  "saving",
  "spending",
  "credit",
  "investing",
]);

export const metaverseLedgerTypeEnum = pgEnum("metaverse_ledger_type", [
  "quiz_reward",
  "deposit",
  "withdraw",
  "interest",
  "buy_want",
  "buy_asset",
  "impulse_buy",
  "unexpected_expense",
  "insurance_saved",
]);

export interface MetaversePendingFlashSale {
  itemId: string;
  itemName: string;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  headline: string;
  emoji: string;
}

export type MetaverseEquippedCosmetics = EquippedCosmetics;

export interface MetaverseRoomPlacement {
  itemId: string;
  col: number;
  row: number;
}

export const metaverseProfiles = pgTable(
  "metaverse_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    guestId: uuid("guest_id")
      .references((): AnyPgColumn => guests.id, { onDelete: "cascade" })
      .notNull()
      .unique(),
    classId: uuid("class_id")
      .references((): AnyPgColumn => classes.id, { onDelete: "cascade" })
      .notNull(),
    gradeTrack: metaverseGradeTrackEnum("grade_track")
      .default("elementary")
      .notNull(),
    metaverseProgram: jsonb("metaverse_program").$type<FinplayProgram>(),
    cash: integer("cash").default(2000).notNull(),
    savings: integer("savings").default(0).notNull(),
    principalDeposited: integer("principal_deposited").default(0).notNull(),
    savingsGoalAmount: integer("savings_goal_amount").default(5000).notNull(),
    savingsGoalLabel: text("savings_goal_label")
      .default("목표 아이템 모으기")
      .notNull(),
    virtualDay: integer("virtual_day").default(1).notNull(),
    quizzesSinceDay: integer("quizzes_since_day").default(0).notNull(),
    streak: integer("streak").default(0).notNull(),
    impulseBuyCount: integer("impulse_buy_count").default(0).notNull(),
    resistedImpulseCount: integer("resisted_impulse_count").default(0).notNull(),
    avatarColor: text("avatar_color").default("#3b82f6").notNull(),
    equippedJson: jsonb("equipped_json")
      .$type<MetaverseEquippedCosmetics>()
      .default({})
      .notNull(),
    roomLayoutJson: jsonb("room_layout_json")
      .$type<MetaverseRoomPlacement[]>()
      .default([])
      .notNull(),
    pendingFlashSaleJson: jsonb("pending_flash_sale_json").$type<MetaversePendingFlashSale | null>(),
    posX: integer("pos_x").default(480).notNull(),
    posY: integer("pos_y").default(320).notNull(),
    lastEmote: text("last_emote"),
    lastEmoteAt: timestamp("last_emote_at", { withTimezone: true }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("metaverse_profiles_class_updated_idx").on(
      table.classId,
      table.updatedAt,
    ),
    index("metaverse_profiles_class_seen_idx").on(
      table.classId,
      table.lastSeenAt,
    ),
  ],
);

export const metaverseQuizzes = pgTable(
  "metaverse_quizzes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id").references((): AnyPgColumn => classes.id, {
      onDelete: "cascade",
    }),
    createdBy: uuid("created_by"),
    slug: text("slug").unique(),
    gradeTrack: metaverseGradeTrackEnum("grade_track").notNull(),
    quizType: metaverseQuizTypeEnum("quiz_type").notNull(),
    category: metaverseQuizCategoryEnum("category")
      .default("allowance")
      .notNull(),
    prompt: text("prompt").notNull(),
    acceptedAnswersJson: jsonb("accepted_answers_json")
      .$type<string[]>()
      .notNull(),
    hintText: text("hint_text").default("").notNull(),
    explanation: text("explanation").notNull(),
    rewardAmount: integer("reward_amount").default(1000).notNull(),
    isCustom: boolean("is_custom").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("metaverse_quizzes_lookup_idx").on(
      table.gradeTrack,
      table.quizType,
      table.isActive,
    ),
    index("metaverse_quizzes_class_idx").on(table.classId),
    index("metaverse_quizzes_creator_idx").on(table.createdBy),
  ],
);

export const metaverseQuizAttempts = pgTable(
  "metaverse_quiz_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .references((): AnyPgColumn => metaverseProfiles.id, {
        onDelete: "cascade",
      })
      .notNull(),
    quizId: uuid("quiz_id")
      .references((): AnyPgColumn => metaverseQuizzes.id, {
        onDelete: "cascade",
      })
      .notNull(),
    submittedAnswer: text("submitted_answer").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    rewardEarned: integer("reward_earned").default(0).notNull(),
    usedHint: boolean("used_hint").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("metaverse_attempts_profile_quiz_correct_idx").on(
      table.profileId,
      table.quizId,
      table.isCorrect,
    ),
    index("metaverse_attempts_profile_created_idx").on(
      table.profileId,
      table.createdAt,
    ),
  ],
);

export const metaverseItems = pgTable(
  "metaverse_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .references((): AnyPgColumn => metaverseProfiles.id, {
        onDelete: "cascade",
      })
      .notNull(),
    itemId: text("item_id").notNull(),
    quantity: integer("quantity").default(1).notNull(),
    purchasedAt: timestamp("purchased_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("metaverse_item_profile_item").on(
      table.profileId,
      table.itemId,
    ),
  ],
);

export const metaverseLedgerEntries = pgTable(
  "metaverse_ledger_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    profileId: uuid("profile_id")
      .references((): AnyPgColumn => metaverseProfiles.id, {
        onDelete: "cascade",
      })
      .notNull(),
    entryType: metaverseLedgerTypeEnum("entry_type").notNull(),
    amount: integer("amount").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    description: text("description").notNull(),
    virtualDay: integer("virtual_day").default(1).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("metaverse_ledger_profile_created_idx").on(
      table.profileId,
      table.createdAt,
    ),
    index("metaverse_ledger_profile_type_idx").on(
      table.profileId,
      table.entryType,
    ),
  ],
);

export const metaverseProfilesRelations = relations(
  metaverseProfiles,
  ({ one, many }) => ({
    guest: one(guests, {
      fields: [metaverseProfiles.guestId],
      references: [guests.id],
    }),
    class: one(classes, {
      fields: [metaverseProfiles.classId],
      references: [classes.id],
    }),
    items: many(metaverseItems),
    ledgerEntries: many(metaverseLedgerEntries),
    quizAttempts: many(metaverseQuizAttempts),
  }),
);

export const metaverseQuizzesRelations = relations(
  metaverseQuizzes,
  ({ one, many }) => ({
    class: one(classes, {
      fields: [metaverseQuizzes.classId],
      references: [classes.id],
    }),
    attempts: many(metaverseQuizAttempts),
  }),
);

export const metaverseQuizAttemptsRelations = relations(
  metaverseQuizAttempts,
  ({ one }) => ({
    profile: one(metaverseProfiles, {
      fields: [metaverseQuizAttempts.profileId],
      references: [metaverseProfiles.id],
    }),
    quiz: one(metaverseQuizzes, {
      fields: [metaverseQuizAttempts.quizId],
      references: [metaverseQuizzes.id],
    }),
  }),
);

export const metaverseItemsRelations = relations(
  metaverseItems,
  ({ one }) => ({
    profile: one(metaverseProfiles, {
      fields: [metaverseItems.profileId],
      references: [metaverseProfiles.id],
    }),
  }),
);

export const metaverseLedgerEntriesRelations = relations(
  metaverseLedgerEntries,
  ({ one }) => ({
    profile: one(metaverseProfiles, {
      fields: [metaverseLedgerEntries.profileId],
      references: [metaverseProfiles.id],
    }),
  }),
);
