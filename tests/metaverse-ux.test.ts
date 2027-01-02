import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReportContents } from "../apps/metaverse/components/modals/ReportModal";
import {
  buildReportCardFilename,
  buildReportCardPayload,
  wrapKoreanText,
} from "../apps/metaverse/lib/report-card-export";
import type { TownStateDto } from "../apps/metaverse/actions/game";
import { buildFinancialReport } from "@repo/utils/metaverse";

function makeSampleState(overrides?: Partial<TownStateDto>): TownStateDto {
  const report = buildFinancialReport({
    cash: 1500,
    savings: 3500,
    impulseBuyCount: 0,
    resistedImpulseCount: 2,
    ledgerEntries: [
      { entryType: "quiz_reward", amount: 1500 },
      { entryType: "interest", amount: 200 },
      { entryType: "buy_asset", amount: -1000 },
    ],
    ownedItems: [{ itemId: "tool-insurance", quantity: 1 }],
    totalQuizAttempts: 5,
    correctQuizCount: 4,
  });

  return {
    profileId: "prof-1",
    nickname: "초등 민수/1반",
    className: "서울초 5학년 1반",
    classCode: "ABC123",
    classStatus: "active",
    gradeTrack: "elementary",
    program: null,
    programLocked: false,
    cash: 1500,
    savings: 3500,
    principalDeposited: 3300,
    savingsGoalAmount: 5000,
    savingsGoalLabel: "황금왕관",
    virtualDay: 3,
    quizzesSinceDay: 1,
    quizzesPerDay: 3,
    streak: 2,
    interestRate: 0.05,
    avatarColor: "#10b981",
    equipped: {},
    roomLayout: [],
    ownedItems: [{ itemId: "tool-insurance", quantity: 1 }],
    ledgerEntries: [
      {
        id: "l1",
        entryType: "quiz_reward",
        amount: 1500,
        balanceAfter: 1500,
        description: "OX 광장 퀴즈 정답",
        virtualDay: 3,
        createdAt: "2026-12-27T00:00:00.000Z",
      },
      {
        id: "l2",
        entryType: "buy_asset",
        amount: -1000,
        balanceAfter: 500,
        description: "[자산] 생활 보험권 구매",
        virtualDay: 2,
        createdAt: "2026-12-26T23:55:00.000Z",
      },
    ],
    pendingFlashSale: null,
    report,
    ...overrides,
  };
}

describe("Metaverse student report card export helpers", () => {
  it("renders settled OX rows once, separately from the aggregate score and ledger", () => {
    const sample = makeSampleState();
    const state: TownStateDto = {
      ...sample,
      report: { ...sample.report, correctQuizCount: 3, quizAccuracy: 60 },
      classStatus: "ended",
      oxAnswers: [
        { id: "q3", prompt: "마지막 문제", answer: "미선택", isCorrect: false, reward: 0 },
        { id: "q2", prompt: "두 번째 문제", answer: "X", isCorrect: false, reward: 0 },
        { id: "q1", prompt: "첫 문제", answer: "O", isCorrect: true, reward: 1500 },
      ],
    };
    const html = renderToStaticMarkup(createElement(ReportContents, { state }));
    expect(html).toContain("60%");
    expect(html).toContain("3 / 5문항");
    expect(html).toContain("OX 답안 기록 · 3문제");
    expect(html).toMatch(/마지막 문제.*미선택.*두 번째 문제.*내 답 X · 오답.*첫 문제.*내 답 O · 정답/);
    expect(html.match(/보상 1,500원/g)).toHaveLength(1);
    expect(html.match(/\+1,500원/g)).toHaveLength(1);
    expect(html).not.toContain("<dialog");
  });

  it("sanitizes unsafe filename characters and preserves Korean nickname", () => {
    expect(buildReportCardFilename("초등 민수/1반:*?", 3)).toBe(
      "핀플레이_금융리포트_초등_민수_1반_Day3.png",
    );
    expect(buildReportCardFilename("   ", 1)).toBe("핀플레이_금융리포트_Day1.png");
    const blank = buildReportCardPayload(makeSampleState({ nickname: "" }));
    expect(blank.studentLine).not.toMatch(/^ ·|참여자|Lily/);
  });

  it("wraps long Korean text cleanly without dropping words", () => {
    const wrapped = wrapKoreanText(
      "버는 용돈의 상당 부분을 꾸준히 저축해 이자 혜택을 챙기는 탄탄한 저축가입니다.",
      16,
    );
    expect(wrapped.length).toBeGreaterThanOrEqual(2);
    expect(wrapped.join(" ")).toBe(
      "버는 용돈의 상당 부분을 꾸준히 저축해 이자 혜택을 챙기는 탄탄한 저축가입니다.",
    );
  });

  it("builds complete report card payload with KPIs, formatted amounts, and capped ledger entries", () => {
    const state = makeSampleState();
    const payload = buildReportCardPayload(state, new Date("2026-12-27T09:00:00Z"));

    expect(payload.issuedDate).toBe("2026.12.27");
    expect(payload.totalAssetsText).toBe("5,000원");
    expect(payload.cashAndSavingsText).toBe("현금 1,500원 · 저축 3,500원");
    expect(payload.metrics).toHaveLength(4);
    expect(payload.metrics[0]?.value).toBe("70%");
    expect(payload.metrics[2]?.value).toBe("80%");
    expect(payload.recentEntries).toHaveLength(2);
    expect(payload.recentEntries[0]?.amountText).toBe("+1,500원");
    expect(payload.recentEntries[1]?.amountText).toBe("-1,000원");
  });
});
