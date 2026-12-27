/**
 * @file 유스핀 타운 경제 엔진: 단리/복리 이자, 입출금/구매 검증, 라운드 정산, 소비 성향 진단 리포트, CSV 내보내기.
 */
import {
  GOLDEN_PIGGYBANK_BONUS_RATE,
  GOLDEN_PIGGYBANK_ITEM_ID,
  GRADE_TRACK_META,
  METAVERSE_ITEMS,
  UNEXPECTED_EVENTS,
} from "./catalog";
import type {
  DayAdvanceResult,
  FinancialReport,
  FlashSaleOffer,
  GradeTrack,
  ItemDef,
  LedgerEntryDto,
  OwnedItemDto,
  PersonaCode,
} from "./types";

export const QUIZZES_PER_VIRTUAL_DAY = 3;
export const MAX_TRANSFER_AMOUNT = 10_000_000;

export function formatWon(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString("ko-KR")}원`;
}

export function calculateInterestRate(
  gradeTrack: GradeTrack,
  hasGoldenPiggyBank: boolean,
): number {
  const base = GRADE_TRACK_META[gradeTrack].baseInterestRate;
  return Number(
    (base + (hasGoldenPiggyBank ? GOLDEN_PIGGYBANK_BONUS_RATE : 0)).toFixed(4),
  );
}

export interface DailyInterestInput {
  gradeTrack: GradeTrack;
  savings: number;
  principalDeposited?: number;
  hasGoldenPiggyBank: boolean;
}

/**
 * 가상 하루(Day) 경과 시 은행 이자 계산.
 * - 초등 트랙: 단리 (원금 기준 이자, 단 원금이 현재 저축액보다 크면 현재 저축액 기준)
 * - 중등·고등 트랙: 복리 (누적 이자 포함 전체 저축 잔액 기준)
 */
export function calculateDailyInterest(input: DailyInterestInput): {
  interestEarned: number;
  rateApplied: number;
} {
  const rateApplied = calculateInterestRate(
    input.gradeTrack,
    input.hasGoldenPiggyBank,
  );
  if (input.savings <= 0) {
    return { interestEarned: 0, rateApplied };
  }

  const meta = GRADE_TRACK_META[input.gradeTrack];
  const baseAmount =
    meta.interestType === "simple" && input.principalDeposited !== undefined
      ? Math.max(0, Math.min(input.savings, input.principalDeposited))
      : input.savings;

  if (baseAmount <= 0) {
    return { interestEarned: 0, rateApplied };
  }

  // 10원 단위 반올림 (최소 10원 보장: 100원 이상 저축 시)
  const rawInterest = baseAmount * rateApplied;
  const rounded = Math.round(rawInterest / 10) * 10;
  const interestEarned = rounded > 0 ? rounded : baseAmount >= 100 ? 10 : 0;

  return { interestEarned, rateApplied };
}

export function validateBankTransfer(params: {
  action: "deposit" | "withdraw";
  amount: number;
  cash: number;
  savings: number;
}): { ok: true; amount: number } | { ok: false; error: string } {
  const { action, amount, cash, savings } = params;
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) {
    return { ok: false, error: "금액은 정수 원 단위로 입력해 주세요." };
  }
  if (amount <= 0) {
    return { ok: false, error: "0원보다 큰 금액을 입력해 주세요." };
  }
  if (amount > MAX_TRANSFER_AMOUNT) {
    return { ok: false, error: "한 번에 처리할 수 있는 금액을 초과했습니다." };
  }
  if (action === "deposit" && amount > cash) {
    return { ok: false, error: "보유 현금이 부족합니다." };
  }
  if (action === "withdraw" && amount > savings) {
    return { ok: false, error: "저축 잔액이 부족합니다." };
  }
  return { ok: true, amount };
}

export function validateItemPurchase(params: {
  item: ItemDef | undefined;
  cash: number;
  ownedQuantity: number;
  discountPercent?: number;
}): { ok: true; finalPrice: number } | { ok: false; error: string } {
  const { item, cash, ownedQuantity, discountPercent = 0 } = params;
  if (!item) {
    return { ok: false, error: "존재하지 않는 아이템입니다." };
  }
  if (!item.consumable && ownedQuantity > 0) {
    return { ok: false, error: "이미 보유 중인 영구 아이템입니다." };
  }
  const safeDiscount = Math.min(50, Math.max(0, discountPercent));
  const finalPrice = Math.max(
    100,
    Math.round((item.price * (1 - safeDiscount / 100)) / 100) * 100,
  );
  if (cash < finalPrice) {
    return {
      ok: false,
      error: `현금이 부족합니다. (필요: ${formatWon(finalPrice)})`,
    };
  }
  return { ok: true, finalPrice };
}

export interface DayAdvanceInput {
  gradeTrack: GradeTrack;
  currentVirtualDay: number;
  cash: number;
  savings: number;
  principalDeposited?: number;
  hasGoldenPiggyBank: boolean;
  insuranceCount: number;
  ownedItemIds: readonly string[];
  /** 테스트 결정론을 위한 난수 함수 (0..1) */
  rng?: () => number;
}

/**
 * 퀴즈 1라운드(3문항) 완료 시 가상 하루(Day +1) 정산.
 * 1) 은행 이자 계산
 * 2) 55% 확률로 돌발 생활 이벤트 발생 (생활 보험권 보유 시 100% 방어)
 * 3) 45% 확률로 미보유 치장/가구 20% 반짝 한정 세일 유혹 제안
 */
export function resolveDayAdvance(input: DayAdvanceInput): DayAdvanceResult {
  const rng = input.rng ?? Math.random;
  const newVirtualDay = input.currentVirtualDay + 1;

  const { interestEarned, rateApplied } = calculateDailyInterest({
    gradeTrack: input.gradeTrack,
    savings: input.savings,
    principalDeposited: input.principalDeposited,
    hasGoldenPiggyBank: input.hasGoldenPiggyBank,
  });

  // 돌발 생활 이벤트
  let unexpectedEvent: DayAdvanceResult["unexpectedEvent"] = null;
  if (rng() < 0.55 && UNEXPECTED_EVENTS.length > 0) {
    const idx =
      Math.floor(rng() * UNEXPECTED_EVENTS.length) % UNEXPECTED_EVENTS.length;
    const picked = UNEXPECTED_EVENTS[idx];
    if (picked) {
      const mult = GRADE_TRACK_META[input.gradeTrack].eventCostMultiplier;
      const cost = Math.max(
        300,
        Math.round((picked.baseCost * mult) / 100) * 100,
      );
      const protectedByInsurance = input.insuranceCount > 0;
      unexpectedEvent = {
        eventId: picked.id,
        title: picked.title,
        description: picked.description,
        cost,
        protectedByInsurance,
        lesson: picked.lesson,
        emoji: picked.emoji,
      };
    }
  }

  // 반짝 한정 세일 (충동구매 유혹: 미보유 욕구 아이템 중 1개 20% 할인)
  let flashSale: FlashSaleOffer | null = null;
  if (rng() < 0.45) {
    const ownedSet = new Set(input.ownedItemIds);
    const candidates = METAVERSE_ITEMS.filter(
      (item) =>
        (item.kind === "want_cosmetic" || item.kind === "want_furniture") &&
        !ownedSet.has(item.id),
    );
    if (candidates.length > 0) {
      const idx = Math.floor(rng() * candidates.length) % candidates.length;
      const picked = candidates[idx];
      if (picked) {
        const discountPercent = 20;
        const salePrice = Math.max(
          100,
          Math.round((picked.price * (1 - discountPercent / 100)) / 100) * 100,
        );
        flashSale = {
          itemId: picked.id,
          itemName: picked.name,
          originalPrice: picked.price,
          salePrice,
          discountPercent,
          headline: `오늘만 반짝 ${discountPercent}% 특가! 지금 안 사면 놓쳐요!`,
          emoji: picked.emoji,
        };
      }
    }
  }

  return {
    newVirtualDay,
    interestEarned,
    interestRateApplied: rateApplied,
    unexpectedEvent,
    flashSale,
  };
}

export interface LedgerAggregateRow {
  entryType: LedgerEntryDto["entryType"];
  totalAbsAmount: number;
  entryCount: number;
}

export interface BuildReportFromAggregatesInput {
  cash: number;
  savings: number;
  impulseBuyCount: number;
  resistedImpulseCount: number;
  ledgerAggregates: readonly LedgerAggregateRow[];
  ownedItems: readonly OwnedItemDto[];
  totalQuizAttempts: number;
  correctQuizCount: number;
}

export interface BuildReportInput {
  cash: number;
  savings: number;
  impulseBuyCount: number;
  resistedImpulseCount: number;
  ledgerEntries: readonly Pick<LedgerEntryDto, "entryType" | "amount">[];
  ownedItems: readonly OwnedItemDto[];
  totalQuizAttempts: number;
  correctQuizCount: number;
}

const PERSONA_DETAILS: Record<
  PersonaCode,
  { title: string; badge: string; summary: string }
> = {
  saver_master: {
    title: "계획형 저축왕",
    badge: "🏦",
    summary:
      "버는 용돈의 상당 부분을 꾸준히 저축해 이자 혜택을 챙기는 탄탄한 저축가입니다.",
  },
  asset_builder: {
    title: "전략적 자산 설계자",
    badge: "📈",
    summary:
      "황금 저금통·생활 보험권 등 미래 수익과 위험 대비에 먼저 투자하는 똑똑한 금융가입니다.",
  },
  balanced_planner: {
    title: "균형 잡힌 용돈 플래너",
    badge: "⚖️",
    summary:
      "저축·자산·즐거운 소비 사이의 균형을 안정적으로 유지하며 합리적으로 판단합니다.",
  },
  impulse_explorer: {
    title: "자유로운 충동 탐험가",
    badge: "🛍️",
    summary:
      "꾸미기 소비와 반짝 세일에 쉽게 끌리는 편이에요. 선저축 후소비 습관을 연습하면 크게 성장해요!",
  },
  starter_learner: {
    title: "새싹 금융 탐험가",
    badge: "🌱",
    summary:
      "이제 막 유스핀 타운에서 용돈 관리를 시작했어요. 퀴즈·저축·상점을 고루 체험해 보세요!",
  },
};

/**
 * SQL GROUP BY(entry_type) 집계 결과로부터 O(1) 크기로 용돈 교육 리포트를 산출합니다.
 */
export function buildFinancialReportFromAggregates(
  input: BuildReportFromAggregatesInput,
): FinancialReport {
  const totalAssets = Math.max(0, input.cash) + Math.max(0, input.savings);
  let totalEarned = 0;
  let totalWantSpent = 0;
  let totalAssetSpent = 0;
  let totalInterestEarned = 0;
  let totalUnexpectedSpent = 0;
  let insuranceSavedCount = 0;

  for (const agg of input.ledgerAggregates) {
    const absAmt = Math.abs(agg.totalAbsAmount);
    switch (agg.entryType) {
      case "quiz_reward":
        totalEarned += absAmt;
        break;
      case "interest":
        totalInterestEarned += absAmt;
        totalEarned += absAmt;
        break;
      case "buy_want":
      case "impulse_buy":
        totalWantSpent += absAmt;
        break;
      case "buy_asset":
        totalAssetSpent += absAmt;
        break;
      case "unexpected_expense":
        totalUnexpectedSpent += absAmt;
        break;
      case "insurance_saved":
        insuranceSavedCount += agg.entryCount;
        break;
      default:
        break;
    }
  }

  const savingsRate =
    totalAssets > 0 ? Math.round((input.savings / totalAssets) * 100) : 0;
  const totalShoppingSpent = totalWantSpent + totalAssetSpent;
  const assetRatio =
    totalShoppingSpent > 0
      ? Math.round((totalAssetSpent / totalShoppingSpent) * 100)
      : 0;
  const quizAccuracy =
    input.totalQuizAttempts > 0
      ? Math.round((input.correctQuizCount / input.totalQuizAttempts) * 100)
      : 0;
  const totalImpulseEvents = input.impulseBuyCount + input.resistedImpulseCount;
  const impulseControlRate =
    totalImpulseEvents > 0
      ? Math.round((input.resistedImpulseCount / totalImpulseEvents) * 100)
      : 100;

  const hasAssetTools = input.ownedItems.some(
    (item) =>
      item.quantity > 0 &&
      (item.itemId === GOLDEN_PIGGYBANK_ITEM_ID ||
        item.itemId === "tool-insurance" ||
        item.itemId === "tool-bicycle"),
  );

  // 페르소나 판정
  let personaCode: PersonaCode = "starter_learner";
  const hasMeaningfulActivity =
    input.totalQuizAttempts >= 2 ||
    totalShoppingSpent > 0 ||
    input.savings > 0;

  if (hasMeaningfulActivity) {
    if (
      (totalWantSpent > totalAssetSpent * 2 &&
        savingsRate < 20 &&
        totalWantSpent >= 1200) ||
      (input.impulseBuyCount >= 2 && impulseControlRate < 40)
    ) {
      personaCode = "impulse_explorer";
    } else if (
      (assetRatio >= 45 || hasAssetTools) &&
      savingsRate >= 25 &&
      totalAssetSpent >= 1000
    ) {
      personaCode = "asset_builder";
    } else if (savingsRate >= 50) {
      personaCode = "saver_master";
    } else {
      personaCode = "balanced_planner";
    }
  }

  const persona = PERSONA_DETAILS[personaCode];
  const strengths: string[] = [];
  const advice: string[] = [];

  if (savingsRate >= 40) {
    strengths.push(`총자산의 ${savingsRate}%를 은행에 저축해 이자 수익 기반을 잘 다졌어요.`);
  } else {
    advice.push("수입이 생기면 30% 이상 먼저 유스핀 은행에 저축하는 '선저축 후소비'를 실천해 보세요.");
  }

  if (totalAssetSpent > 0 || insuranceSavedCount > 0) {
    strengths.push("보험권이나 황금 저금통 같은 경제 도구(자산)의 가치를 잘 이해하고 활용했어요.");
  } else {
    advice.push("꾸미기 아이템뿐만 아니라 황금 저금통·생활 보험권 같은 '경제 자산' 아이템도 함께 비교해 보세요.");
  }

  if (quizAccuracy >= 75 && input.totalQuizAttempts >= 3) {
    strengths.push(`금융 퀴즈 정답률 ${quizAccuracy}%로 개념 이해도가 매우 뛰어납니다.`);
  } else if (input.totalQuizAttempts > 0) {
    advice.push("틀린 퀴즈의 해설을 꼭 읽어보고 OX 광장과 퀴즈 센터에 다시 도전해 보세요.");
  }

  if (input.resistedImpulseCount > 0) {
    strengths.push(`반짝 한정 세일 유혹을 ${input.resistedImpulseCount}번 이겨내며 계획 소비를 지켰어요.`);
  }
  if (input.impulseBuyCount > 0) {
    advice.push("할인 문구를 보더라도 '지금 꼭 필요한가?'를 10초만 더 고민해 보면 충동구매를 줄일 수 있어요.");
  }

  if (strengths.length === 0) {
    strengths.push("유스핀 타운에서 첫 금융 체험을 시작했어요!");
  }
  if (advice.length === 0) {
    advice.push("목표 저축 금액을 정하고 황금 저금통과 복리 이자로 더 큰 목표에 도전해 보세요.");
  }

  return {
    totalAssets,
    cash: input.cash,
    savings: input.savings,
    totalEarned,
    totalWantSpent,
    totalAssetSpent,
    totalInterestEarned,
    totalUnexpectedSpent,
    insuranceSavedCount,
    savingsRate,
    assetRatio,
    quizAccuracy,
    totalQuizAttempts: input.totalQuizAttempts,
    correctQuizCount: input.correctQuizCount,
    impulseBuyCount: input.impulseBuyCount,
    resistedImpulseCount: input.resistedImpulseCount,
    impulseControlRate,
    personaCode,
    personaTitle: persona.title,
    personaBadge: persona.badge,
    personaSummary: persona.summary,
    strengths,
    advice,
  };
}

/**
 * 학생의 거래 원장·보유 자산·퀴즈 기록을 분석해 용돈 교육 리포트와 5대 소비 성향을 산출합니다.
 */
export function buildFinancialReport(input: BuildReportInput): FinancialReport {
  const map = new Map<LedgerEntryDto["entryType"], LedgerAggregateRow>();
  for (const entry of input.ledgerEntries) {
    const prev = map.get(entry.entryType);
    const absAmt = Math.abs(entry.amount);
    if (prev) {
      prev.totalAbsAmount += absAmt;
      prev.entryCount += 1;
    } else {
      map.set(entry.entryType, {
        entryType: entry.entryType,
        totalAbsAmount: absAmt,
        entryCount: 1,
      });
    }
  }

  return buildFinancialReportFromAggregates({
    cash: input.cash,
    savings: input.savings,
    impulseBuyCount: input.impulseBuyCount,
    resistedImpulseCount: input.resistedImpulseCount,
    ledgerAggregates: Array.from(map.values()),
    ownedItems: input.ownedItems,
    totalQuizAttempts: input.totalQuizAttempts,
    correctQuizCount: input.correctQuizCount,
  });
}

/**
 * CSV 수식 인젝션 방지 및 RFC 4180 이스케이프.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export interface StudentCsvRow {
  nickname: string;
  gradeTrack: string;
  virtualDay: number;
  cash: number;
  savings: number;
  totalAssets: number;
  savingsRate: number;
  quizAccuracy: number;
  totalQuizAttempts: number;
  personaTitle: string;
}

export function buildStudentsReportCsv(rows: readonly StudentCsvRow[]): string {
  const header = [
    "학생명",
    "학년 트랙",
    "가상 일자",
    "보유 현금",
    "저축 잔액",
    "총 자산",
    "저축률(%)",
    "퀴즈 정답률(%)",
    "퀴즈 풀이 수",
    "소비 성향",
  ].map(escapeCsvCell);

  const lines = rows.map((row) =>
    [
      row.nickname,
      row.gradeTrack,
      row.virtualDay,
      row.cash,
      row.savings,
      row.totalAssets,
      row.savingsRate,
      row.quizAccuracy,
      row.totalQuizAttempts,
      row.personaTitle,
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  // UTF-8 BOM 포함 (Excel 한글 깨짐 방지)
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}`;
}

export interface DetailedStudentCsvRow extends StudentCsvRow {
  totalEarned: number;
  totalWantSpent: number;
  totalAssetSpent: number;
  totalInterestEarned: number;
  assetRatio: number;
  impulseControlRate: number;
  ownedItemCount: number;
  updatedAt: string;
}

/**
 * 학교·기관 보고서용 상세 학급 결과 CSV (요약 KPI + 학생별 전체 금융 지표, UTF-8 BOM).
 */
export function buildDetailedClassReportCsv(params: {
  className: string;
  classCode: string;
  exportedAtIso: string;
  rows: readonly DetailedStudentCsvRow[];
}): string {
  const { className, classCode, exportedAtIso, rows } = params;
  const count = rows.length;
  const avgAssets =
    count > 0
      ? Math.round(rows.reduce((s, r) => s + r.totalAssets, 0) / count)
      : 0;
  const avgSavingsRate =
    count > 0
      ? Math.round(rows.reduce((s, r) => s + r.savingsRate, 0) / count)
      : 0;
  const avgAccuracy =
    count > 0
      ? Math.round(rows.reduce((s, r) => s + r.quizAccuracy, 0) / count)
      : 0;

  const metaLines = [
    ["수업명", className, "수업 코드", classCode, "추출 시각", exportedAtIso],
    [
      "참여 학생 수",
      `${count}명`,
      "평균 총자산",
      avgAssets,
      "평균 저축률(%)",
      avgSavingsRate,
      "평균 정답률(%)",
      avgAccuracy,
    ],
    [],
  ].map((r) => r.map(escapeCsvCell).join(","));

  const header = [
    "학생명",
    "학년 트랙",
    "가상 일자",
    "보유 현금",
    "저축 잔액",
    "총 자산",
    "누적 수입",
    "꾸미기 소비",
    "자산 투자",
    "누적 이자",
    "저축률(%)",
    "자산투자비율(%)",
    "퀴즈 정답률(%)",
    "퀴즈 풀이 수",
    "충동방어율(%)",
    "보유 아이템 수",
    "소비 성향",
    "최근 활동",
  ].map(escapeCsvCell);

  const dataLines = rows.map((row) =>
    [
      row.nickname,
      row.gradeTrack,
      row.virtualDay,
      row.cash,
      row.savings,
      row.totalAssets,
      row.totalEarned,
      row.totalWantSpent,
      row.totalAssetSpent,
      row.totalInterestEarned,
      row.savingsRate,
      row.assetRatio,
      row.quizAccuracy,
      row.totalQuizAttempts,
      row.impulseControlRate,
      row.ownedItemCount,
      row.personaTitle,
      row.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return `\uFEFF${[...metaLines, header.join(","), ...dataLines].join("\r\n")}`;
}
