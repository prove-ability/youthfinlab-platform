import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { eq } from "drizzle-orm";
import * as schema from "../packages/db/src/schema";
import { db, engine } from "./database";
import { createSession } from "./identity";
import * as clients from "../apps/admin/src/actions/clientActions";
import * as managers from "../apps/admin/src/actions/managerActions";
import * as classes from "../apps/admin/src/actions/classActions";
import * as adminMetaverse from "../apps/admin/src/actions/metaverseActions";
import * as financeQR from "../apps/finance-sim/actions/qr-auth";
import * as metaverseQR from "../apps/metaverse/actions/qr-auth";
import * as metaverseAuth from "../apps/metaverse/actions/auth";
import * as metaverseGame from "../apps/metaverse/actions/game";
import {
  GOLDEN_PIGGYBANK_ITEM_ID,
  INSURANCE_ITEM_ID,
  NEWSPAPER_ITEM_ID,
} from "@repo/utils/metaverse";

const { generateDrizzleJson, generateMigration } = createRequire(
  import.meta.url,
)("drizzle-kit/api");

beforeAll(async () => {
  const ddl = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  );
  for (const statement of ddl) await engine.exec(statement);
});

afterAll(async () => {
  await engine.close();
});

function form(values: Record<string, string | number>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, String(value));
  }
  return data;
}

async function createActiveMetaverseClass(name = "유스핀랩 용돈 메타버스반") {
  const client = await clients.createClientAction(
    form({ name: "서울테스트초등학교" }),
  );
  expect(client.success).toBe(true);
  const manager = await managers.createManager(
    client.data.id,
    form({ name: "김강사", mobile_phone: "", email: "" }),
  );
  expect(manager.success).toBe(true);

  const created = await classes.createClass(
    form({
      name,
      managerId: manager.data.id,
      clientId: client.data.id,
      programType: "metaverse",
      loginMethod: "qr",
      totalDays: 1,
      difficulty: "normal",
    }),
  );
  expect(created.data?.id).toBeDefined();
  expect(created.data?.programType).toBe("metaverse");

  const statusRes = await classes.updateClassStatus(created.data!.id, "active");
  expect(statusRes.success).toBe(true);

  return {
    id: created.data!.id,
    code: created.data!.code,
  };
}

describe("YouthFinLab Platform Admin + Metaverse Full Integration (PGlite)", () => {
  it("integrates metaverse class creation, QR verification, custom quiz CRUD, anti-cheat game loop, and admin analytics", async () => {
    // 1. 어드민: 메타버스 수업 생성 & QR 토큰 발급
    const mvClass = await createActiveMetaverseClass();
    const qrRes = await classes.generateQRToken(mvClass.id);
    expect(qrRes.success).toBe(true);
    expect(qrRes.qrToken).toBeDefined();

    // QR 검증: metaverse 앱은 통과, finance-sim 앱은 차단, 오답 토큰 차단
    expect(
      (await metaverseQR.verifyQRToken(qrRes.qrToken!, mvClass.id)).success,
    ).toBe(true);
    expect(
      (await financeQR.verifyQRToken(qrRes.qrToken!, mvClass.id)).success,
    ).toBe(false);
    expect((await metaverseQR.verifyQRToken("bad-token", mvClass.id)).success).toBe(
      false,
    );

    // 2. 어드민: 기본 45문항 시드 및 커스텀 퀴즈 CRUD
    const initialQuizzes = await adminMetaverse.getMetaverseQuizzes();
    expect(Array.isArray(initialQuizzes)).toBe(true);
    if (!Array.isArray(initialQuizzes)) throw new Error("Expected quiz array");
    expect(initialQuizzes).toHaveLength(45);

    // 잘못된 OX 정답 거부
    const invalidOx = await adminMetaverse.createMetaverseQuiz({
      gradeTrack: "elementary",
      quizType: "ox",
      category: "saving",
      prompt: "테스트 잘못된 OX 문제입니다",
      acceptedAnswersRaw: "Z",
      explanation: "O 또는 X만 허용해야 합니다.",
      rewardAmount: 500,
    });
    expect(invalidOx.success).toBe(false);

    // 커스텀 단답형 퀴즈 등록 (초성 힌트 자동 생성 확인)
    const createdQuiz = await adminMetaverse.createMetaverseQuiz({
      gradeTrack: "elementary",
      quizType: "short",
      category: "allowance",
      prompt: "내가 받은 용돈과 쓴 돈을 기록하는 노트를 무엇이라 할까요?",
      acceptedAnswersRaw: "용돈기입장, 용돈 기입장, 가계부",
      explanation: "용돈기입장을 쓰면 낭비를 줄이고 계획적으로 소비할 수 있어요.",
      rewardAmount: 1500,
      classId: mvClass.id,
    });
    expect(createdQuiz.success).toBe(true);
    if (!createdQuiz.success || !createdQuiz.data) throw new Error("Quiz creation failed");
    expect(createdQuiz.data.hintText).toBe("ㅇㄷㄱㅇㅈ");

    // 커스텀 퀴즈 수정
    const updatedQuiz = await adminMetaverse.updateMetaverseQuiz(
      createdQuiz.data.id,
      {
        gradeTrack: "elementary",
        quizType: "short",
        category: "allowance",
        prompt: "내가 받은 용돈과 지출을 기록하는 공책의 이름은?",
        acceptedAnswersRaw: "용돈기입장, 가계부",
        explanation: "용돈기입장 기록은 합리적 소비의 첫걸음입니다.",
        rewardAmount: 1800,
        classId: mvClass.id,
      },
    );
    expect(updatedQuiz.success).toBe(true);
    if (!updatedQuiz.success || !updatedQuiz.data) throw new Error("Quiz update failed");
    expect(updatedQuiz.data.rewardAmount).toBe(1800);

    // 기본 시드 퀴즈 삭제 차단 확인
    const seedQuiz = initialQuizzes.find((q) => !q.isCustom)!;
    const deleteSeed = await adminMetaverse.deleteMetaverseQuiz(seedQuiz.id);
    expect(deleteSeed.success).toBe(false);

    // 3. 학생 QR 입장 + 중복 닉네임 방어
    const joinRes = await metaverseQR.createQRGuestSession(
      mvClass.id,
      "초등민수",
      "elementary",
      "#10b981",
    );
    expect(joinRes.success).toBe(true);

    const dupJoin = await metaverseQR.createQRGuestSession(
      mvClass.id,
      "초등민수",
      "elementary",
    );
    expect(dupJoin.success).toBe(false);

    // 세션 확인 및 초기 타운 상태 검증
    const state0 = await metaverseGame.getTownState();
    expect(state0.nickname).toBe("초등민수");
    expect(state0.gradeTrack).toBe("elementary");
    expect(state0.cash).toBe(2000);
    expect(state0.savings).toBe(0);
    expect(state0.virtualDay).toBe(1);

    // 4. 서버 권위형 퀴즈 출제 — 정답/해설/힌트 절대 미노출 검증!
    const nextShort = await metaverseGame.getNextQuiz("short");
    expect(nextShort).not.toBeNull();
    expect(nextShort!.id).toBe(createdQuiz.data.id); // 커스텀 문제 우선 출제
    expect("acceptedAnswers" in nextShort!).toBe(false);
    expect("acceptedAnswersJson" in nextShort!).toBe(false);
    expect("explanation" in nextShort!).toBe(false);
    expect("hintText" in nextShort!).toBe(false);

    // 경제신문 미보유 상태에서 힌트 사용 거부
    const hintFail = await metaverseGame.useNewspaperHint(nextShort!.id);
    expect(hintFail.success).toBe(false);

    // 경제신문(600원) 구매 후 힌트 사용 성공 & 1장 소모 검증
    const buyPaper = await metaverseGame.buyShopItem(NEWSPAPER_ITEM_ID);
    expect(buyPaper.success).toBe(true);
    if (!buyPaper.success) throw new Error("Failed buying paper");
    expect(buyPaper.state.cash).toBe(1400);

    const hintOk = await metaverseGame.useNewspaperHint(nextShort!.id);
    expect(hintOk.success).toBe(true);
    if (hintOk.success) {
      expect(hintOk.hintText).toBe("ㅇㄷㄱㅇㅈ");
      expect(hintOk.remainingNewspapers).toBe(0);
    }

    // 5. 단답형 정답 제출 (공백 포함 답안 정규화 채점)
    const submit1 = await metaverseGame.submitQuizAnswer({
      quizId: nextShort!.id,
      answer: "  용돈 기입장! ",
      usedHint: true,
    });
    expect(submit1.success).toBe(true);
    if (!submit1.success) throw new Error("Submit failed");
    expect(submit1.isCorrect).toBe(true);
    expect(submit1.rewardEarned).toBe(1800);
    expect(submit1.state.cash).toBe(3200);
    expect(submit1.state.streak).toBe(1);
    expect(submit1.state.quizzesSinceDay).toBe(1);

    // 6. 같은 문제 재풀이(무한 파밍 방어 → 20% 복습 보상, 스트릭 미증가)
    const submitRepeat = await metaverseGame.submitQuizAnswer({
      quizId: nextShort!.id,
      answer: "가계부",
    });
    expect(submitRepeat.success).toBe(true);
    if (!submitRepeat.success) throw new Error("Repeat submit failed");
    expect(submitRepeat.isCorrect).toBe(true);
    expect(submitRepeat.isReviewReward).toBe(true);
    expect(submitRepeat.rewardEarned).toBe(400); // 1800 * 0.2 = 360 -> 400원 반올림
    expect(submitRepeat.state.streak).toBe(1);
    expect(submitRepeat.state.quizzesSinceDay).toBe(2);

    // 7. 은행 입출금 검증 & 치팅 방어
    expect(
      (await metaverseGame.bankTransfer({ action: "deposit", amount: -500 })).success,
    ).toBe(false);
    expect(
      (await metaverseGame.bankTransfer({ action: "deposit", amount: 999999 })).success,
    ).toBe(false);

    const depRes = await metaverseGame.bankTransfer({
      action: "deposit",
      amount: 2000,
    });
    expect(depRes.success).toBe(true);
    if (!depRes.success) throw new Error("Deposit failed");
    expect(depRes.state.savings).toBe(2000);
    expect(depRes.state.cash).toBe(1600);

    // 8. 생활 보험권(1,000원) 구매 후 3번째 퀴즈 풀이 → 가상 하루(Day 2) 정산 + 이자 지급!
    const buyIns = await metaverseGame.buyShopItem(INSURANCE_ITEM_ID);
    expect(buyIns.success).toBe(true);

    const nextOx = await metaverseGame.getNextQuiz("ox");
    expect(nextOx).not.toBeNull();
    const submit3 = await metaverseGame.submitQuizAnswer({
      quizId: nextOx!.id,
      answer: "O",
    });
    expect(submit3.success).toBe(true);
    if (!submit3.success) throw new Error("3rd quiz submit failed");
    expect(submit3.dayAdvance).not.toBeNull();
    expect(submit3.dayAdvance!.newVirtualDay).toBe(2);
    // 초등 단리 5% * 2,000원 = 100원 이자 지급 검증!
    expect(submit3.dayAdvance!.interestEarned).toBe(100);
    expect(submit3.state.virtualDay).toBe(2);
    expect(submit3.state.quizzesSinceDay).toBe(0);
    expect(submit3.state.savings).toBe(2100);

    // 9. 미보유 아이템 장착/배치 치팅 차단 검증
    const cheatEquip = await metaverseGame.saveAvatarAndRoom({
      equipped: { hat: "hat-crown" },
    });
    expect(cheatEquip.success).toBe(false);

    const cheatFurniture = await metaverseGame.saveAvatarAndRoom({
      roomLayout: [{ itemId: "furn-trophy", col: 0, row: 0 }],
    });
    expect(cheatFurniture.success).toBe(false);

    // 현금 출금 후 치장/가구 구매 → 정상 장착/배치 + 영구 아이템 중복 구매 차단 검증
    await metaverseGame.bankTransfer({ action: "withdraw", amount: 2100 });
    const buyCap = await metaverseGame.buyShopItem("hat-cap"); // 1200원
    expect(buyCap.success).toBe(true);
    // 영구 아이템 재구매 차단
    const buyCapAgain = await metaverseGame.buyShopItem("hat-cap");
    expect(buyCapAgain.success).toBe(false);

    const saveValid = await metaverseGame.saveAvatarAndRoom({
      avatarColor: "#8b5cf6",
      equipped: { hat: "hat-cap" },
    });
    expect(saveValid.success).toBe(true);
    if (saveValid.success) {
      expect(saveValid.state.equipped.hat).toBe("hat-cap");
    }

    // 10. 서버 발급 반짝 세일 응답 테스트 (저항/절제)
    await db
      .update(schema.metaverseProfiles)
      .set({
        pendingFlashSaleJson: {
          itemId: "furn-plant",
          itemName: "몬스테라 화분",
          originalPrice: 1400,
          salePrice: 1100,
          discountPercent: 20,
          headline: "반짝 특가!",
          emoji: "🪴",
        },
      })
      .where(eq(schema.metaverseProfiles.id, state0.profileId));

    const resistRes = await metaverseGame.respondToFlashSale("resist");
    expect(resistRes.success).toBe(true);
    if (resistRes.success) {
      expect(resistRes.state.pendingFlashSale).toBeNull();
      expect(resistRes.state.report.resistedImpulseCount).toBe(1);
    }
    // 세일 종료 후 재응답 차단
    expect((await metaverseGame.respondToFlashSale("buy")).success).toBe(false);

    // 11. 어드민 대시보드 & 학생 상세 리포트 & CSV 내보내기 검증
    const mvClasses = await adminMetaverse.getMetaverseClasses();
    expect(Array.isArray(mvClasses)).toBe(true);
    if (Array.isArray(mvClasses)) {
      const target = mvClasses.find((c) => c.id === mvClass.id);
      expect(target).toBeDefined();
      expect(target!.participantCount).toBe(1);
    }

    const summary = await adminMetaverse.getMetaverseClassSummary(mvClass.id);
    if ("success" in summary) throw new Error("Expected summary object");
    expect(summary.participantCount).toBe(1);
    expect(summary.students[0]!.nickname).toBe("초등민수");
    expect(summary.csvContent.startsWith("\uFEFF")).toBe(true);
    expect(summary.csvContent).toContain("초등민수");

    const detail = await adminMetaverse.getMetaverseStudentDetail(state0.profileId);
    expect(detail).not.toBeNull();
    if (detail && !("success" in detail)) {
      expect(detail.nickname).toBe("초등민수");
      expect(detail.ledgerEntries.length).toBeGreaterThanOrEqual(4);
      expect(detail.recentAttempts).toHaveLength(3);
    }

    // 12. 커스텀 퀴즈 삭제 정리
    const delCustom = await adminMetaverse.deleteMetaverseQuiz(createdQuiz.data.id);
    expect(delCustom.success).toBe(true);
  });

  it("supports quickJoinMetaverse into OPEN demo class and grade track switching", async () => {
    const res = await metaverseAuth.quickJoinMetaverse({
      nickname: "고등지민",
      gradeTrack: "high",
      classCode: "",
      avatarColor: "#7c3aed",
    });
    expect(res.success).toBe(true);

    const state = await metaverseGame.getTownState();
    expect(state.nickname).toBe("고등지민");
    expect(state.classCode).toBe("OPEN");
    expect(state.gradeTrack).toBe("high");
    expect(state.cash).toBe(5000);
    expect(state.interestRate).toBe(0.08);

    // 황금 저금통(3,500원) 구매 → 이자율 8% -> 11% 영구 상승 검증!
    const buyPiggy = await metaverseGame.buyShopItem(GOLDEN_PIGGYBANK_ITEM_ID);
    expect(buyPiggy.success).toBe(true);
    if (buyPiggy.success) {
      expect(buyPiggy.state.interestRate).toBe(0.11);
      expect(buyPiggy.state.cash).toBe(1500);
    }

    // 존재하지 않는 수업 코드 거부
    const badCode = await metaverseAuth.quickJoinMetaverse({
      nickname: "테스트",
      gradeTrack: "middle",
      classCode: "NOPE99",
    });
    expect(badCode.success).toBe(false);
    // Restore session clean
    await createSession(null as unknown as { id: string; name: string; loginId: string; classId: string });
  });
});
