import { GOLDEN_PIGGYBANK_ITEM_ID, INSURANCE_ITEM_ID } from "./catalog";
import { QUIZZES_PER_VIRTUAL_DAY, resolveDayAdvance } from "./economy";
import { calculateQuizReward, type QuizRewardInput } from "./quiz-grading";
import type {
  DayAdvanceResult,
  FlashSaleOffer,
  GradeTrack,
  LedgerEntryDto,
  OwnedItemDto,
  QuizType,
} from "./types";

export interface QuizSettlementInput extends Omit<QuizRewardInput, "previousStreak"> {
  profile: {
    id: string;
    gradeTrack: GradeTrack;
    cash: number;
    savings: number;
    principalDeposited: number;
    virtualDay: number;
    quizzesSinceDay: number;
    streak: number;
    pendingFlashSaleJson: FlashSaleOffer | null;
  };
  items: readonly (OwnedItemDto & { id: string })[];
  quizType: QuizType;
  rng?: () => number;
}

type SettlementEntry = Omit<LedgerEntryDto, "id" | "createdAt"> & {
  profileId: string;
};

/** 실시간 채점과 수업 종료 시 일괄 정산에 동일한 보상·가상일 규칙을 적용합니다. */
export function settleQuiz(input: QuizSettlementInput) {
  const { profile, items } = input;
  const rewardInfo = calculateQuizReward({
    baseReward: input.baseReward,
    isCorrect: input.isCorrect,
    previousStreak: profile.streak,
    alreadySolvedCorrectly: input.alreadySolvedCorrectly,
  });
  const changes = {
    cash: profile.cash + rewardInfo.rewardEarned,
    savings: profile.savings,
    virtualDay: profile.virtualDay,
    quizzesSinceDay: profile.quizzesSinceDay + 1,
    streak: rewardInfo.nextStreak,
    pendingFlashSaleJson: profile.pendingFlashSaleJson,
  };
  const ledger: SettlementEntry[] = [];

  if (rewardInfo.rewardEarned > 0) {
    const label = input.quizType === "ox" ? "OX 광장 퀴즈 정답" : "단답 퀴즈 센터 정답";
    ledger.push({
      profileId: profile.id,
      entryType: "quiz_reward",
      amount: rewardInfo.rewardEarned,
      balanceAfter: changes.cash,
      description: rewardInfo.isReviewReward
        ? `${label} (복습 보상)`
        : rewardInfo.streakBonus > 0
          ? `${label} (${rewardInfo.nextStreak}연속 보너스 포함)`
          : label,
      virtualDay: changes.virtualDay,
    });
  }

  let dayAdvance: DayAdvanceResult | null = null;
  let insurance: { id: string; quantity: number } | undefined;
  if (changes.quizzesSinceDay >= QUIZZES_PER_VIRTUAL_DAY) {
    changes.quizzesSinceDay = 0;
    const owned = items.filter((item) => item.quantity > 0);
    const insuranceRow = owned.find((item) => item.itemId === INSURANCE_ITEM_ID);
    dayAdvance = resolveDayAdvance({
      gradeTrack: profile.gradeTrack,
      currentVirtualDay: profile.virtualDay,
      cash: changes.cash,
      savings: changes.savings,
      principalDeposited: profile.principalDeposited,
      hasGoldenPiggyBank: owned.some((item) => item.itemId === GOLDEN_PIGGYBANK_ITEM_ID),
      insuranceCount: insuranceRow?.quantity ?? 0,
      ownedItemIds: owned.map((item) => item.itemId),
      rng: input.rng,
    });
    changes.virtualDay = dayAdvance.newVirtualDay;

    if (dayAdvance.interestEarned > 0) {
      changes.savings += dayAdvance.interestEarned;
      ledger.push({
        profileId: profile.id,
        entryType: "interest",
        amount: dayAdvance.interestEarned,
        balanceAfter: changes.savings,
        description: `Day ${changes.virtualDay} 유스핀 은행 이자 (${Math.round(dayAdvance.interestRateApplied * 100)}%)`,
        virtualDay: changes.virtualDay,
      });
    }

    const event = dayAdvance.unexpectedEvent;
    if (event?.protectedByInsurance && insuranceRow) {
      insurance = { id: insuranceRow.id, quantity: insuranceRow.quantity - 1 };
      ledger.push({
        profileId: profile.id,
        entryType: "insurance_saved",
        amount: 0,
        balanceAfter: changes.cash,
        description: `생활 보험권 방어: ${event.title} (${event.cost.toLocaleString("ko-KR")}원 절약)`,
        virtualDay: changes.virtualDay,
      });
    } else if (event) {
      const actualCost = Math.min(changes.cash, event.cost);
      changes.cash -= actualCost;
      ledger.push({
        profileId: profile.id,
        entryType: "unexpected_expense",
        amount: -actualCost,
        balanceAfter: changes.cash,
        description: `돌발 지출: ${event.title}`,
        virtualDay: changes.virtualDay,
      });
    }

    if (dayAdvance.flashSale) {
      changes.pendingFlashSaleJson = dayAdvance.flashSale;
    }
  }

  return { changes, ledger, insurance, rewardInfo, dayAdvance };
}
