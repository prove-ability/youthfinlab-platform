import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import * as schema from "../packages/db/src/schema";
import { db, engine } from "./database";
import { LiveOx } from "../apps/metaverse/worker/live-ox";
import { OX_REVIEW_MS } from "../apps/metaverse/lib/ox-timer";
import { admin } from "./identity";
import { deleteSession, getSession, getSignedSession } from "../apps/metaverse/lib/session";
import * as identity from "../apps/metaverse/app/api/classroom/identity/route";
import * as clients from "../apps/admin/src/actions/clientActions";
import * as managers from "../apps/admin/src/actions/managerActions";
import * as classes from "../apps/admin/src/actions/classActions";
import * as adminUsers from "../apps/admin/src/actions/userActions";
import * as adminMetaverse from "../apps/admin/src/actions/metaverseActions";
import * as financeQR from "../apps/finance-sim/actions/qr-auth";
import * as metaverseQR from "../apps/metaverse/actions/qr-auth";
import * as metaverseAuth from "../apps/metaverse/actions/auth";
import * as metaverseGame from "../apps/metaverse/actions/game";
import * as presence from "../apps/metaverse/app/api/presence/route";
import { verifyCredentials as verifyMetaverseAccount } from "../apps/metaverse/lib/auth";
import {
  AUDIENCE_META,
  FINPLAY_AUDIENCES,
  FINPLAY_TOPICS,
  TOPIC_META,
  defaultProgram,
  finplayMapTheme,
  parseFinplayProgram,
  type FinplayProgram,
  GOLDEN_PIGGYBANK_ITEM_ID,
  INSURANCE_ITEM_ID,
  NEWSPAPER_ITEM_ID,
  OX_PAD_O,
  OX_PAD_X,
  PLAYER_SPAWN,
} from "@repo/utils/metaverse";

// Keep the admin fixture, but run actual Finplay cookie and membership checks.
vi.mock("./identity", async (original) => ({
  ...await original<typeof import("./identity")>(),
  ...await import("../apps/metaverse/lib/session"),
  ...await import("../apps/metaverse/lib/with-auth"),
}));
vi.mock("next/headers", () => {
  const jar = new Map<string, string>();
  return {
    headers: async () => new Headers(),
    cookies: async () => ({
      get: (name: string) => jar.has(name) ? { value: jar.get(name) } : undefined,
      set: (name: string, value: string) => jar.set(name, value),
      delete: (name: string) => jar.delete(name),
    }),
  };
});

const { generateDrizzleJson, generateMigration } = createRequire(
  import.meta.url,
)("drizzle-kit/api");

beforeAll(async () => {
  vi.stubEnv("SESSION_SECRET", randomUUID());
  const ddl = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  );
  for (const statement of ddl) await engine.exec(statement);
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await engine.close();
});

// Exercise the real private binding contract while replacing only Cloudflare storage.
const oxRooms = new Map<string, LiveOx>();
const waitUntil = vi.fn<(task: Promise<void>) => void>();
vi.mock("../apps/admin/cloudflare-context", () => ({
  getCloudflareContext: () => ({ ctx: { waitUntil }, env: { FINPLAY_ROOMS: {
    idFromName: (id: string) => id,
    get: (id: string) => ({
      fetch: async (request: Request) => {
        const room = oxRooms.get(id) ?? localRoom(id, []);
        if (request.url === "https://room/close-ox") {
          return Response.json({ attempts: room.closeOx(Date.now()) });
        }
        if (request.url === "https://room/class-ended") {
          room.endClass();
          return new Response(null, { status: 204 });
        }
        if (request.url !== "https://room/teacher-ox") return new Response(null, { status: 404 });
        return Response.json(room.control(await request.json(), Date.now()));
      },
    }),
  } } }),
}));

const padsByMap = {
  campus: { O: OX_PAD_O, X: OX_PAD_X },
  yeouido: { O: { x: 791, y: 668 }, X: { x: 1127, y: 672 } },
};

function localRoom(classId: string, players: string[]) {
  const entries = new Map<string, unknown>();
  const room = new LiveOx({
    kv: {
      get: <T>(key: string) => entries.get(key) as T | undefined,
      put: (key, value) => entries.set(key, structuredClone(value)),
      delete: key => entries.delete(key),
    },
    setAlarm: async () => {}, deleteAlarm: async () => {},
  }, process.env.SESSION_SECRET!, () => players, () => {}, () => {});
  oxRooms.set(classId, room);
  return room;
}

async function instructorRound(classId: string, profile: string) {
  const room = localRoom(classId, [profile]);
  const lobby = await adminMetaverse.controlLiveOx(classId, "prepare", "idle");
  if (!lobby.success) throw Error(lobby.message);
  const started = await adminMetaverse.controlLiveOx(classId, "start", lobby.state.version);
  if (!started.success) throw Error(started.message);
  const { version, endsAt, quizId } = started.state;
  const question = room.student(profile, Date.now());
  expect(question.result).toBeNull();
  expect(question).not.toHaveProperty("answer");
  expect(question).not.toHaveProperty("explanation");
  return {
    id: quizId,
    finish(position: { x: number; y: number }) {
      room.moved(profile, version, position, endsAt - 1);
      room.advance(endsAt);
      const receipt = room.student(profile, endsAt).result?.receipt;
      if (!receipt) throw Error("No teacher result");
      return { quizId, classRound: receipt };
    },
  };
}

async function atOxDeadline(input: ReturnType<Awaited<ReturnType<typeof instructorRound>>["finish"]>) {
  const now = vi.spyOn(Date, "now").mockReturnValue(input.classRound.readyAt);
  try {
    return await metaverseGame.submitQuizAnswer(input);
  } finally {
    now.mockRestore();
  }
}

// PGlite handles BEGIN and COMMIT outside tx.query. Four statements inside
// the callback correspond to six commands on the production connection.
function observeOxTransactions() {
  const calls: { sql: string; params?: unknown[] }[][] = [];
  const outside = vi.spyOn(engine, "query");
  const transaction = engine.transaction.bind(engine);
  const observed = vi.spyOn(engine, "transaction").mockImplementation((run) => transaction(async (tx) => {
    const queries = vi.spyOn(tx, "query");
    try {
      return await run(tx);
    } finally {
      calls.push(queries.mock.calls.map(([sql, params]) => ({ sql, params })));
      queries.mockRestore();
    }
  }));
  return {
    calls, outside,
    restore() {
      observed.mockRestore();
      outside.mockRestore();
    },
  };
}

async function readTownPage(status: "active" | "ended") {
  const reads = vi.spyOn(db, "batch");
  const query = vi.spyOn(engine, "query");
  try {
    const page = await metaverseGame.getTownPageState();
    const size = status === "ended" ? 5 : 4;
    expect(page.classStatus).toBe(status);
    expect(reads).toHaveBeenCalledOnce();
    expect(reads.mock.calls[0]![0]).toHaveLength(size);
    // PGlite performs each batched statement separately. The membership check
    // must be the only additional read, even for the final OX history.
    expect(query).toHaveBeenCalledTimes(size + 1);
    if (status === "active") expect(page).not.toHaveProperty("oxAnswers");
    return page;
  } finally {
    query.mockRestore();
    reads.mockRestore();
  }
}

function form(values: Record<string, string | number>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, String(value));
  }
  return data;
}

async function createActiveMetaverseClass(name = "유스핀랩 용돈 메타버스반", program?: FinplayProgram) {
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
      ...(program ? { metaverseProgram: JSON.stringify(program) } : {}),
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
  it("upgrades existing classes and balances without rewriting legacy profiles, even on a second run", async () => {
    const sql = readFileSync("packages/db/migrations/0042_finplay_program.sql", "utf8");
    await engine.transaction(async (tx) => {
      // Temporary tables shadow the public schema only inside this transaction.
      await tx.exec(`
        CREATE TEMP TABLE classes (code text) ON COMMIT DROP;
        CREATE TEMP TABLE metaverse_profiles (cash integer) ON COMMIT DROP;
        INSERT INTO classes VALUES ('OLD123');
        INSERT INTO metaverse_profiles VALUES (487000);
      `);
      await tx.exec(sql);
      await tx.exec(sql);
      expect((await tx.query("SELECT * FROM classes")).rows).toEqual([
        { code: "OLD123", metaverse_program: null },
      ]);
      expect((await tx.query("SELECT * FROM metaverse_profiles")).rows).toEqual([
        { cash: 487000, metaverse_program: null },
      ]);
    });
  });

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

    // 2. 새 과정과 기존 수업의 문항을 각각 확인하고 직접 만든 퀴즈를 관리합니다.
    const initialQuizzes = await adminMetaverse.getMetaverseQuizzes();
    expect(Array.isArray(initialQuizzes)).toBe(true);
    if (!Array.isArray(initialQuizzes)) throw new Error("Expected quiz array");
    expect(initialQuizzes.filter((q) => q.legacySeed)).toHaveLength(45);
    expect(initialQuizzes.filter((q) => !q.legacySeed && !q.isCustom)).toHaveLength(48);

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
      qrRes.qrToken!,
      "초등민수",
      "elementary",
      "#10b981",
    );
    expect(joinRes.success).toBe(true);

    const dupJoin = await metaverseQR.createQRGuestSession(
      mvClass.id,
      qrRes.qrToken!,
      "초등민수",
      "elementary",
    );
    expect(dupJoin.success).toBe(false);

    // 세션 확인 및 초기 타운 상태 검증
    const reads = vi.spyOn(db, "batch");
    const state0 = await metaverseGame.getTownState();
    expect(reads).toHaveBeenCalledTimes(1);
    expect(reads.mock.calls[0]![0]).toHaveLength(4);
    reads.mockRestore();
    expect(state0.nickname).toBe("초등민수");
    expect(state0.gradeTrack).toBe("elementary");
    expect(state0.cash).toBe(100_000);
    expect(state0.savings).toBe(0);
    expect(state0.virtualDay).toBe(1);

    // 4. 서버 권위형 퀴즈 출제 — 정답/해설/힌트 절대 미노출 검증!
    const query = vi.spyOn(engine, "query");
    const nextShort = await metaverseGame.getNextQuiz("short");
    expect(query).toHaveBeenCalledTimes(2); // 프로필과 출제 후보. 전체 정답 이력 조회 없음
    query.mockRestore();
    expect(nextShort).not.toBeNull();
    expect(nextShort!.alreadySolved).toBe(false);
    expect(nextShort!.id).toBe(createdQuiz.data.id); // 커스텀 문제 우선 출제
    expect("acceptedAnswers" in nextShort!).toBe(false);
    expect("acceptedAnswersJson" in nextShort!).toBe(false);
    expect("explanation" in nextShort!).toBe(false);
    expect("hintText" in nextShort!).toBe(false);

    // 경제신문 미보유 상태에서 힌트 사용 거부
    const hintFail = await metaverseGame.useNewspaperHint(nextShort!.id);
    expect(hintFail.success).toBe(false);

    // 경제신문(10,000원) 구매 후 힌트 사용 성공 & 1장 소모 검증
    const buyPaper = await metaverseGame.buyShopItem(NEWSPAPER_ITEM_ID);
    expect(buyPaper.success).toBe(true);
    if (!buyPaper.success) throw new Error("Failed buying paper");
    expect(buyPaper.state.cash).toBe(90_000);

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
    expect(submit1.state.cash).toBe(91_800);
    expect(submit1.state.streak).toBe(1);
    expect(submit1.state.quizzesSinceDay).toBe(1);
    const following = await metaverseGame.getNextQuiz("short");
    expect(following!.id).not.toBe(nextShort!.id);
    expect(following!.alreadySolved).toBe(false);
    expect((await metaverseGame.getNextQuiz("short", following!.id))!.id).not.toBe(following!.id);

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
      amount: 50_000,
    });
    expect(depRes.success).toBe(true);
    if (!depRes.success) throw new Error("Deposit failed");
    expect(depRes.state.savings).toBe(50_000);
    expect(depRes.state.cash).toBe(42_200);

    // 8. 생활 보험권(20,000원) 구매 후 3번째 퀴즈 풀이 → 가상 하루(Day 2) 정산 + 이자 지급!
    const buyIns = await metaverseGame.buyShopItem(INSURANCE_ITEM_ID);
    expect(buyIns.success).toBe(true);

    expect(await metaverseGame.getNextQuiz("ox")).toBeNull();
    const nextOx = await instructorRound(mvClass.id, state0.profileId);
    const submit3 = await atOxDeadline(nextOx.finish(OX_PAD_O));
    expect(submit3.success).toBe(true);
    if (!submit3.success) throw new Error("3rd quiz submit failed");
    expect(submit3.dayAdvance).not.toBeNull();
    expect(submit3.dayAdvance!.newVirtualDay).toBe(2);
    // 돈 쓰기 코스 단리 5% * 50,000원 = 2,500원 이자 지급 검증!
    expect(submit3.dayAdvance!.interestEarned).toBe(2500);
    expect(submit3.state.virtualDay).toBe(2);
    expect(submit3.state.quizzesSinceDay).toBe(0);
    expect(submit3.state.savings).toBe(52_500);

    // 9. 무료 아바타 스타일 장착 허용 + 비허용 치팅 ID / 미보유 가구 배치 차단 검증
    const freeAvatarEquip = await metaverseGame.saveAvatarAndRoom({
      avatarColor: "#8b5cf6",
      equipped: {
        hair: "hair-twintail",
        hairColor: "#3B2822",
        outfit: "outfit-uniform",
        hat: "hat-crown",
        pet: "pet-shiba",
      },
    });
    expect(freeAvatarEquip.success).toBe(true);
    if (freeAvatarEquip.success) {
      expect(freeAvatarEquip.state.equipped.hat).toBe("hat-crown");
      expect(freeAvatarEquip.state.equipped.hair).toBe("hair-twintail");
      expect(freeAvatarEquip.state.equipped.pet).toBe("pet-shiba");
    }

    const cheatInvalidAvatar = await metaverseGame.saveAvatarAndRoom({
      equipped: { hat: "hat-hacked-item" },
    });
    expect(cheatInvalidAvatar.success).toBe(false);

    const cheatFurniture = await metaverseGame.saveAvatarAndRoom({
      roomLayout: [{ itemId: "furn-trophy", col: 0, row: 0 }],
    });
    expect(cheatFurniture.success).toBe(false);

    // 현금 출금 후 영구 아이템 구매 및 중복 구매 차단 검증
    await metaverseGame.bankTransfer({ action: "withdraw", amount: 52_500 });
    const buyCap = await metaverseGame.buyShopItem("hat-cap"); // 20,000원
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

  it("persists custom avatars through entry, wardrobe, room-only updates and reload", async () => {
    const course = await createActiveMetaverseClass("코디 테스트");
    const appearance = {
      gender: "female",
      face: "round",
      hair: "twins",
      hairColor: "#765FA8",
      skin: "#AE6547",
      eyes: "sparkle",
      eyeColor: "#238275",
      costume: "char-male-b",
    } as const;
    const outfit = { character: "char-female-b", appearance, hat: "hat-beret" };
    // 이전 클라이언트의 연령대와 파생된 머리 끝 색상은 프로필에 저장하지 않습니다.
    const submitted = {
      ...outfit,
      appearance: { ...appearance, age: "child", hairColor: "#765fa8", tips: "#FFFFFF" },
    };
    const joined = await metaverseAuth.quickJoinMetaverse({
      nickname: "코디테스트",
      classCode: course.code,
      gradeTrack: "middle",
      equipped: submitted,
    });
    expect(joined.success).toBe(true);
    const initial = await metaverseGame.getTownState();
    expect(initial.equipped).toEqual(outfit);

    // A pre-existing profile can save its outfit without losing any active choices.
    const legacy = { ...outfit, appearance: { ...appearance, age: "mature" } };
    await db.update(schema.metaverseProfiles)
      .set({ equippedJson: legacy })
      .where(eq(schema.metaverseProfiles.id, initial.profileId));
    const reopened = await metaverseGame.getTownState();
    expect(await metaverseGame.saveAvatarAndRoom({ equipped: reopened.equipped }))
      .toMatchObject({ success: true, state: { equipped: outfit, nickname: "코디테스트" } });
    expect((await metaverseGame.getTownState()).equipped).toEqual(outfit);

    const updated = {
      character: "char-male-d",
      appearance: { gender: "male", face: "square", hair: "part", eyes: "cat" },
      eyewear: "eye-glasses",
    } as const;
    const saved = await metaverseGame.saveAvatarAndRoom({ equipped: updated });
    expect(saved).toMatchObject({ success: true, state: { equipped: updated, nickname: "코디테스트" } });
    const room = await metaverseGame.saveAvatarAndRoom({ roomLayout: [] });
    expect(room.success).toBe(true);
    expect((await metaverseGame.getTownState()).equipped).toEqual(updated);

    for (const invalid of [
      { face: "not-in-catalog" },
      { eyes: "not-in-catalog" },
      { costume: "hat-cat-ears" },
      { eyeColor: "not-a-color" },
      { skin: "#000001" },
    ]) {
      const result = await metaverseGame.saveAvatarAndRoom({
        equipped: { ...updated, appearance: invalid },
      });
      expect(result.success).toBe(false);
    }
    const stored = await db.query.metaverseProfiles.findFirst({
      where: eq(schema.metaverseProfiles.id, initial.profileId),
    });
    expect(stored?.equippedJson).toEqual(updated);

    const position = await presence.POST(
      new Request("http://localhost/api/presence", {
        method: "POST",
        body: JSON.stringify({ x: 960, y: 690 }),
      }),
    );
    expect(position.ok).toBe(true);
    const friend = await metaverseAuth.quickJoinMetaverse({
      nickname: "같은반친구",
      classCode: course.code,
      gradeTrack: "middle",
    });
    expect(friend.success).toBe(true);
    const { classmates } = await (await presence.GET()).json();
    expect(classmates).toContainEqual(
      expect.objectContaining({ profileId: initial.profileId, equipped: updated, nickname: "코디테스트" }),
    );
    // An account name is not a substitute for a missing player nickname.
    await db.update(schema.guests).set({ nickname: null }).where(eq(schema.guests.id, stored!.guestId));
    const noNickname = await (await presence.GET()).json();
    expect(noNickname.classmates).toContainEqual(
      expect.objectContaining({ profileId: initial.profileId, nickname: "" }),
    );
  });

  it("grades Yeouido answers at the district plaza, ignoring campus coordinates", async () => {
    const course = await createActiveMetaverseClass("여의도", { ...defaultProgram(), mapTheme: "yeouido" });
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "광장테스트", gradeTrack: "middle", classCode: course.code,
    })).success).toBe(true);
    const state = await metaverseGame.getTownState();
    const profile = await db.query.metaverseProfiles.findFirst({
      where: eq(schema.metaverseProfiles.id, state.profileId),
    });
    expect(profile).toMatchObject({posX:960,posY:929});
    for (const [position,classPad] of [[OX_PAD_O,null],[{x:791,y:668},"O"],[{x:1127,y:672},"X"]] as const) {
      const quiz = await instructorRound(course.id, state.profileId);
      expect(await atOxDeadline(quiz.finish(position))).toMatchObject({success:true, classPad});
    }
    await classes.updateClassStatus(course.id,"ended");
    await deleteSession();
  });

  it("grades classroom OX at the deadline, explains missed pads and records a round only once", async () => {
    const course = await createActiveMetaverseClass("발판으로 푸는 OX", defaultProgram("teen"));
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "발판테스트", gradeTrack: "middle", classCode: course.code,
    })).success).toBe(true);
    const initial = await metaverseGame.getTownState();
    expect(await metaverseGame.getNextQuiz("ox")).toBeNull();
    const quiz = await instructorRound(course.id, initial.profileId);
    const input = quiz.finish(PLAYER_SPAWN);
    const early = await metaverseGame.submitQuizAnswer(input);
    expect(early.success).toBe(false);
    expect(early).not.toHaveProperty("correctAnswerDisplay");
    expect(await metaverseGame.submitQuizAnswer({
      ...input, classRound: { ...input.classRound, readyAt: Date.now() - 3_600_001 },
    })).toMatchObject({ success: false, expired: true });
    expect((await metaverseGame.submitQuizAnswer({ quizId: quiz.id, answer: "O" })).success).toBe(false);
    expect((await metaverseGame.submitQuizAnswer({
      ...input, classRound: { ...input.classRound, readyAt: Date.now() - 1 },
    })).success).toBe(false);
    expect((await metaverseGame.getTownState()).report.totalQuizAttempts).toBe(0);

    expect((await atOxDeadline({ ...input, classRound: { ...input.classRound, livePad: "O" } })).success).toBe(false);
    const missed = await atOxDeadline(input);
    if (!missed.success) throw new Error("Expected missed pad feedback");
    expect(missed).toMatchObject({
      classPad: null, isCorrect: false, rewardEarned: 0,
      correctAnswerDisplay: expect.stringMatching(/^[OX]$/), explanation: expect.stringMatching(/\S/),
      state: { cash: initial.cash, report: { totalQuizAttempts: 1 } },
    });
    expect(await atOxDeadline(input)).toMatchObject({
      classPad: null, rewardEarned: 0, state: { report: { totalQuizAttempts: 1 } },
    });
    const next = await instructorRound(course.id, initial.profileId);
    if (!next) throw new Error("Expected a second question");
    const stored = await db.query.metaverseQuizzes.findFirst({ where: eq(schema.metaverseQuizzes.id, next.id) });
    const correct = stored!.acceptedAnswersJson[0];
    const submitted = next.finish(correct === "O" ? OX_PAD_O : OX_PAD_X);
    expect((await atOxDeadline({ ...submitted, classRound: {
      ...submitted.classRound, baseReward: submitted.classRound.baseReward + 1,
    } })).success).toBe(false);
    // A concurrent edit must not change what was shown on the class board.
    const quizRow = schema.metaverseQuizzes;
    await db.update(quizRow).set({
      acceptedAnswersJson: [correct === "O" ? "X" : "O"], explanation: "수정 이후 해설",
    }).where(eq(quizRow.id, next.id));
    const result = await atOxDeadline(submitted);
    await db.update(quizRow).set({
      acceptedAnswersJson: stored!.acceptedAnswersJson, explanation: stored!.explanation,
    }).where(eq(quizRow.id, next.id));
    if (!result.success) throw new Error("Expected classroom result");
    expect(result).toMatchObject({ classPad: correct, isCorrect: true, explanation: stored!.explanation });
    expect(result.rewardEarned).toBeGreaterThan(0);
    expect(await atOxDeadline(submitted)).toMatchObject({
      classPad: correct, isCorrect: true, state: { cash: result.state.cash, report: { totalQuizAttempts: 2 } },
    });
    await deleteSession();
  });

  it("settles a new OX receipt in four transaction statements and replays it without writes", async () => {
    const course = await createActiveMetaverseClass("OX 정산 검증", defaultProgram("teen"));
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "정산검증", gradeTrack: "middle", classCode: course.code,
    })).success).toBe(true);
    const initial = await metaverseGame.getTownState();
    const round = await instructorRound(course.id, initial.profileId);
    const question = await db.query.metaverseQuizzes.findFirst({
      where: eq(schema.metaverseQuizzes.id, round.id),
    });
    const input = round.finish(question!.acceptedAnswersJson[0] === "O" ? OX_PAD_O : OX_PAD_X);
    const reward = input.classRound.baseReward;
    expect(reward).toBeGreaterThan(0);

    // Fail the ledger write in PostgreSQL and retry exactly the same signed receipt.
    await engine.exec("ALTER TABLE metaverse_ledger_entries ADD CONSTRAINT fail_ox CHECK (false) NOT VALID");
    try {
      await expect(atOxDeadline(input)).rejects.toMatchObject({ cause: { code: "23514" } });
    } finally {
      await engine.exec("ALTER TABLE metaverse_ledger_entries DROP CONSTRAINT fail_ox");
    }
    expect(await metaverseGame.getTownState()).toMatchObject({
      cash: initial.cash, quizzesSinceDay: 0, ledgerEntries: initial.ledgerEntries,
      report: { totalQuizAttempts: 0 },
    });

    const { calls, outside, restore } = observeOxTransactions();
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        expect(await atOxDeadline(input)).toMatchObject({
          success: true, isCorrect: true, rewardEarned: reward,
          state: {
            cash: initial.cash + reward, quizzesSinceDay: 1, report: { totalQuizAttempts: 1 },
            ledgerEntries: [{ entryType: "quiz_reward", amount: reward }, ...initial.ledgerEntries],
          },
        });
      }
      // Only the four post-commit reads per request. Membership is checked under the locks.
      expect(outside).toHaveBeenCalledTimes(8);
    } finally {
      restore();
      await deleteSession();
    }
    expect(calls.map(tx => tx.length)).toEqual([4, 3]);
    for (const tx of calls) {
      expect(tx[0]!.sql).toMatch(/from "classes".*for share/is);
      expect(tx[1]!.sql).toMatch(/from "metaverse_profiles".*for update/is);
      expect(tx[2]!.sql).toContain('from "metaverse_quizzes"');
      expect(tx[2]!.sql).toContain('"metaverse_quiz_attempts"');
      expect(tx[2]!.params).toContain(input.classRound.id);
    }
    const write = calls[0]![3]!.sql;
    expect(write).toMatch(/^with /i);
    expect(write).toContain('insert into "metaverse_quiz_attempts"');
    expect(write).toContain('insert into "metaverse_ledger_entries"');
    expect(write).toContain('update "metaverse_profiles"');
  });

  it.each([0, 1, 2])("settles the third OX answer once in four statements with %i insurance items", async (count) => {
    const course = await createActiveMetaverseClass("하루 정산 검증", defaultProgram("teen"));
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "하루정산", gradeTrack: "middle", classCode: course.code,
    })).success).toBe(true);
    const deposit = await metaverseGame.bankTransfer({ action: "deposit", amount: 50_000 });
    if (!deposit.success) throw new Error(deposit.error);
    const insured = count > 0;
    if (insured) expect((await metaverseGame.buyShopItem(GOLDEN_PIGGYBANK_ITEM_ID)).success).toBe(true);
    for (let i = 0; i < count; i++) {
      expect((await metaverseGame.buyShopItem(INSURANCE_ITEM_ID)).success).toBe(true);
    }
    // Two real missed pads bring the next correct answer to the day boundary without a streak.
    for (let i = 0; i < 2; i++) {
      const round = await instructorRound(course.id, deposit.state.profileId);
      expect(await atOxDeadline(round.finish(PLAYER_SPAWN))).toMatchObject({ success: true, rewardEarned: 0 });
    }
    const before = await metaverseGame.getTownState();
    expect(before.quizzesSinceDay).toBe(2);
    const third = await instructorRound(course.id, before.profileId);
    const question = await db.query.metaverseQuizzes.findFirst({
      where: eq(schema.metaverseQuizzes.id, third.id),
    });
    const input = third.finish(question!.acceptedAnswersJson[0] === "O" ? OX_PAD_O : OX_PAD_X);
    const reward = input.classRound.baseReward;
    const interest = insured ? 4_500 : 3_000; // 6% base plus 3% with the piggy bank.
    const { calls, restore } = observeOxTransactions();
    const random = vi.spyOn(Math, "random").mockReturnValue(0.5); // Expense, no flash sale.
    try {
      const result = await atOxDeadline(input);
      if (!result.success || !result.dayAdvance?.unexpectedEvent) throw new Error("Expected a daily expense");
      const cost = insured ? 0 : result.dayAdvance.unexpectedEvent.cost;
      expect(result).toMatchObject({
        isCorrect: true, rewardEarned: reward,
        dayAdvance: { interestEarned: interest, unexpectedEvent: { protectedByInsurance: insured } },
        state: {
          cash: before.cash + reward - cost, savings: 50_000 + interest, virtualDay: 2, quizzesSinceDay: 0,
          report: {
            totalQuizAttempts: 3, correctQuizCount: 1, totalEarned: reward + interest,
            totalInterestEarned: interest, totalUnexpectedSpent: cost, insuranceSavedCount: insured ? 1 : 0,
          },
        },
      });
      expect(result.state.ownedItems.filter(item => item.itemId === INSURANCE_ITEM_ID)).toEqual(
        count === 2 ? [{ itemId: INSURANCE_ITEM_ID, quantity: 1 }] : [],
      );
      expect(result.state.ledgerEntries).toHaveLength(before.ledgerEntries.length + 3);
      expect(await atOxDeadline(input)).toMatchObject({
        success: true, rewardEarned: reward, dayAdvance: null, state: result.state,
      });
    } finally {
      random.mockRestore();
      restore();
      await deleteSession();
    }
    expect(calls.map(tx => tx.length)).toEqual([4, 3]);
    expect(calls[0]![2]!.sql).toContain('"metaverse_quizzes"');
    expect(calls[0]![2]!.sql).toContain('"metaverse_items"');
    if (count === 1) expect(calls[0]![3]!.sql).toContain('delete from "metaverse_items"');
    if (count === 2) expect(calls[0]![3]!.sql).toContain('update "metaverse_items"');
  });

  it.each(["campus", "yeouido"] as const)(
    "settles disconnected OX players once at class end and keeps only their own report readable on %s",
    async (mapTheme) => {
      const course = await createActiveMetaverseClass("종료 후 리포트", { ...defaultProgram("teen"), mapTheme });
      async function join(nickname: string) {
        await deleteSession();
        expect((await metaverseAuth.quickJoinMetaverse({
          nickname, classCode: course.code, gradeTrack: "middle",
        })).success).toBe(true);
        return metaverseGame.getTownState();
      }
      const peer = await join("먼저퇴장");
      const player = await join("정산확인");
      const peers = [player.profileId, peer.profileId];
      const room = localRoom(course.id, peers);
      const pads = padsByMap[mapTheme];
      const lobby = await adminMetaverse.controlLiveOx(course.id, "prepare", "idle");
      if (!lobby.success) throw Error(lobby.message);
      let version = lobby.state.version;
      const expected: NonNullable<metaverseGame.TownStateDto["oxAnswers"]> = [];
      const now = vi.spyOn(Date, "now");
      try {
        for (let round = 1; round <= 3; round++) {
          const start = await adminMetaverse.controlLiveOx(course.id, "start", version);
          if (!start.success) throw Error(start.message);
          const { quizId, endsAt, prompt } = start.state;
          version = start.state.version;
          const question = await db.query.metaverseQuizzes.findFirst({
            where: eq(schema.metaverseQuizzes.id, quizId),
          });
          const correct = question!.acceptedAnswersJson[0] === "O" ? "O" : "X";
          const answer = round === 3 ? (correct === "O" ? "X" : "O") : correct;
          room.moved(player.profileId, version, pads[answer], endsAt - 1);
          if (round === 1) room.moved(peer.profileId, version, pads[correct], endsAt - 1);
          // The peer misses the second pad and disconnects before its deadline.
          // The remaining player disconnects on the third pad before grading.
          if (round >= 2) peers.pop();
          const closeDuringPlay = round === 3 && mapTheme === "campus";
          now.mockReturnValue(closeDuringPlay ? endsAt - 1 : endsAt);
          room.advance(Date.now());
          const receipt = room.student(player.profileId, Date.now()).result?.receipt;
          if (closeDuringPlay) expect(receipt).toBeUndefined();
          else expect(receipt).toBeDefined();
          const base = question!.rewardAmount;
          const streakBonus = round === 2 ? Math.round((base * 0.1) / 100) * 100 : 0;
          const reward = round === 3 ? 0 : base + streakBonus;
          expected.push({ id: receipt?.id ?? expect.any(String), prompt, answer, isCorrect: round !== 3, reward });
          if (round === 1) {
            // The first save reached PostgreSQL, but the room never got the ACK.
            expect(await metaverseGame.submitQuizAnswer({ quizId, classRound: receipt! }))
              .toMatchObject({ success: true, rewardEarned: reward });
          }
          if (!closeDuringPlay) now.mockReturnValue(endsAt + OX_REVIEW_MS);
        }

        expect((await readTownPage("active")).report.totalQuizAttempts).toBe(1);
        const close = room.closeOx.bind(room);
        const freeze = vi.spyOn(room, "closeOx");
        const cleanup = vi.spyOn(room, "endClass");
        if (mapTheme === "yeouido") {
          freeze.mockImplementationOnce((time) => {
            close(time);
            throw new Error("Lost room response");
          });
          const expectedError = vi.spyOn(console, "error").mockImplementationOnce(() => {});
          waitUntil.mockClear();
          try {
            expect(await classes.updateClassStatus(course.id, "ended")).toMatchObject({
              success: false, error: expect.stringContaining("OX"),
            });
            expect(waitUntil).toHaveBeenCalledOnce();
            await expect(waitUntil.mock.calls[0]![0]).resolves.toBeUndefined();
          } finally {
            expectedError.mockRestore();
          }
          expect(cleanup).not.toHaveBeenCalled();
          expect(await metaverseGame.getTownPageState()).toMatchObject({
            classStatus: "active", report: { totalQuizAttempts: 1 },
          });
        }
        if (mapTheme === "campus") {
          // The DB commit succeeds, but both attempts to notify the room fail.
          const offline = () => { throw new Error("Room unreachable"); };
          cleanup.mockImplementationOnce(offline).mockImplementationOnce(offline);
        }
        const expectedError = mapTheme === "campus"
          ? vi.spyOn(console, "error").mockImplementationOnce(() => {})
          : undefined;
        try {
          const closed = await classes.updateClassStatus(course.id, "ended");
          expect(closed.success).toBe(true);
          expect(closed).not.toMatchObject({ alreadyEnded: true });
        } finally {
          expectedError?.mockRestore();
        }
        expect(cleanup).toHaveBeenCalledTimes(mapTheme === "campus" ? 2 : 1);
        expect(room.classEnded).toBe(mapTheme !== "campus");
        const committed = await readTownPage("ended");
        const stored = await adminMetaverse.getMetaverseClassSummary(course.id);
        if ("success" in stored) throw Error("Expected a committed report");
        freeze.mockClear();
        cleanup.mockClear();

        // The instructor never received the success response. A second tab
        // may still show an active class when a refreshed one also retries.
        const retries = await Promise.all([
          classes.updateClassStatus(course.id, "ended"),
          classes.updateClassStatus(course.id, "ended"),
        ]);
        for (const result of retries) {
          expect(result).toMatchObject({ success: true, alreadyEnded: true, message: expect.stringMatching(/종료/) });
        }
        expect(freeze).not.toHaveBeenCalled();
        expect(cleanup).toHaveBeenCalledTimes(2);
        expect(room.classEnded).toBe(true);
        await expect(metaverseGame.getTownState()).rejects.toThrow("NEXT_REDIRECT");
        await expect(metaverseGame.bankTransfer({ action: "deposit", amount: 1000 })).rejects.toThrow("NEXT_REDIRECT");
        expect((await identity.GET()).status).toBe(403);

        const page = await metaverseGame.getTownPageState();
        expect(page).toEqual(committed);
        const totalEarned = expected.reduce((sum, row) => sum + row.reward, 0);
        expect(page).toMatchObject({
          classStatus: "ended", virtualDay: player.virtualDay + 1, quizzesSinceDay: 0, streak: 0,
          report: { totalQuizAttempts: 3, correctQuizCount: 2, quizAccuracy: 67, totalEarned },
        });
        expect(page.cash).toBe(player.cash + totalEarned - page.report.totalUnexpectedSpent);
        expect(page.oxAnswers).toEqual([...expected].reverse());
        expect(page.ledgerEntries.filter(row => row.entryType === "quiz_reward")).toHaveLength(2);
        expect(await metaverseGame.getTownPageState()).toEqual(page);

        const summary = await adminMetaverse.getMetaverseClassSummary(course.id);
        if ("success" in summary) throw Error("Expected a class report");
        expect(summary.students).toEqual(stored.students);
        expect(summary.classData).toEqual(stored.classData);
        expect(summary).toMatchObject({ participantCount: 2, avgQuizAccuracy: 59, classData: { status: "ended" } });
        expect(summary.students.find(s => s.profileId === player.profileId)?.report).toEqual(page.report);
        expect(summary.students.find(s => s.profileId === peer.profileId)?.report).toMatchObject({
          totalQuizAttempts: 2, correctQuizCount: 1, quizAccuracy: 50, totalEarned: expected[0]!.reward,
        });
        const peerRows = await db.query.metaverseQuizAttempts.findMany({
          where: eq(schema.metaverseQuizAttempts.profileId, peer.profileId),
        });
        expect(peerRows).toContainEqual(expect.objectContaining({
          submittedAnswer: "미선택", isCorrect: false, rewardEarned: 0,
        }));
      } finally {
        now.mockRestore();
        await deleteSession();
      }
    },
  );

  it.each(["campus", "yeouido"] as const)(
    "settles 100 answers once when two instructor tabs close the same live class on %s",
    async (mapTheme) => {
      const program = { ...defaultProgram("adult"), mapTheme };
      const { id: classId } = await createActiveMetaverseClass("동시 종료", program);
      const roster = Array.from({ length: 100 }, (_, i) => ({
        id: randomUUID(), classId, name: "참여자" + i, loginId: randomUUID(),
        password: "", grade: "", mobilePhone: "", affiliation: "",
      }));
      await db.insert(schema.guests).values(roster);
      const profiles = roster.map(guest => ({
        id: randomUUID(), classId, guestId: guest.id, cash: program.startingCash, gradeTrack: "high" as const,
      }));
      await db.insert(schema.metaverseProfiles).values(profiles);
      const ids = profiles.map(p => p.id);
      const room = localRoom(classId, ids);
      const lobby = await adminMetaverse.controlLiveOx(classId, "prepare", "idle");
      if (!lobby.success) throw Error(lobby.message);
      const start = await adminMetaverse.controlLiveOx(classId, "start", lobby.state.version);
      if (!start.success) throw Error(start.message);
      const { quizId, version, endsAt } = start.state;
      const quiz = await db.query.metaverseQuizzes.findFirst({ where: eq(schema.metaverseQuizzes.id, quizId) });
      if (!quiz) throw Error("Missing OX question");
      const pads = padsByMap[mapTheme];
      const correct = quiz.acceptedAnswersJson[0] === "O" ? "O" : "X";
      const wrong = correct === "O" ? "X" : "O";
      const answers = ids.map<"O" | "X" | "미선택">((_, i) => i < 65 ? correct : i < 90 ? wrong : "미선택");
      answers.forEach((answer, i) => {
        if (answer !== "미선택") room.moved(ids[i]!, version, pads[answer], endsAt - 2);
      });
      const freeze = vi.spyOn(room, "closeOx");
      const now = vi.spyOn(Date, "now").mockReturnValue(endsAt - 1);
      waitUntil.mockClear();
      try {
        const results = await Promise.all([
          classes.updateClassStatus(classId, "ended"), classes.updateClassStatus(classId, "ended"),
        ]);
        expect(results.every(r => r.success)).toBe(true);
        expect(results.filter(r => "alreadyEnded" in r && r.alreadyEnded)).toHaveLength(1);
        expect(freeze).toHaveBeenCalledOnce();
        // Keep both requests alive before the room starts collecting votes.
        // A lost instructor response must not cancel the original settlement.
        expect(waitUntil).toHaveBeenCalledTimes(2);
        expect(waitUntil.mock.invocationCallOrder[0]).toBeLessThan(freeze.mock.invocationCallOrder[0]!);
        await expect(Promise.all(waitUntil.mock.calls.map(([task]) => task))).resolves.toEqual([undefined, undefined]);
      } finally {
        now.mockRestore();
      }
      const attempts = await db.query.metaverseQuizAttempts.findMany({
        where: inArray(schema.metaverseQuizAttempts.profileId, ids),
      });
      const ledger = await db.query.metaverseLedgerEntries.findMany({
        where: inArray(schema.metaverseLedgerEntries.profileId, ids),
      });
      const summary = await adminMetaverse.getMetaverseClassSummary(classId);
      if ("success" in summary) throw Error("Expected a class report");
      expect(summary).toMatchObject({ participantCount: 100, avgQuizAccuracy: 65 });
      expect(attempts).toHaveLength(100);
      expect(ledger).toHaveLength(65);
      ids.forEach((id, i) => {
        const reward = i < 65 ? quiz.rewardAmount : 0;
        expect(attempts.find(r => r.profileId === id)).toMatchObject({
          quizId, submittedAnswer: answers[i], isCorrect: i < 65, rewardEarned: reward,
        });
        expect(ledger.filter(r => r.profileId === id).map(r => r.amount)).toEqual(reward ? [reward] : []);
        expect(summary.students.find(r => r.profileId === id)?.report).toMatchObject({
          totalQuizAttempts: 1, correctQuizCount: i < 65 ? 1 : 0,
          totalEarned: reward, totalAssets: program.startingCash + reward,
        });
      });
    },
  );

  it("only lets the owning instructor retry a completed Finplay closure", async () => {
    const course = await createActiveMetaverseClass("종료 권한 검증");
    const room = localRoom(course.id, []);
    expect((await classes.updateClassStatus(course.id, "ended")).success).toBe(true);
    const freeze = vi.spyOn(room, "closeOx");
    const cleanup = vi.spyOn(room, "endClass");
    const owner = admin.id;
    admin.id = randomUUID();
    try {
      expect(await classes.updateClassStatus(course.id, "ended")).toMatchObject({ success: false });
    } finally {
      admin.id = owner;
    }
    expect((await classes.updateClassStatus(course.id, "active")).success).toBe(false);
    expect(freeze).not.toHaveBeenCalled();
    expect(cleanup).not.toHaveBeenCalled();
  });

  it.each(["stock_game", "finance_sim"])("keeps duplicate closure invalid for %s", async (programType) => {
    const client = await clients.createClientAction(form({ name: "금융교육센터" }));
    const manager = await managers.createManager(client.data.id, form({ name: "김강사", mobile_phone: "", email: "" }));
    const created = await classes.createClass(form({
      name: "종료 상태 검증", clientId: client.data.id, managerId: manager.data.id, programType, totalDays: 1,
    }));
    const id = created.data!.id;
    expect((await classes.updateClassStatus(id, "active")).success).toBe(true);
    expect((await classes.updateClassStatus(id, "ended")).success).toBe(true);
    expect((await classes.updateClassStatus(id, "ended")).success).toBe(false);
    expect(oxRooms.has(id)).toBe(false);
  });

  it("rejects missing, blank and reserved codes without creating a public class", async () => {
    await deleteSession();
    const before = await db.$count(schema.classes);
    for (const classCode of [undefined, "", "   ", "OPEN", " open ", "X".repeat(21)]) {
      expect(await metaverseAuth.previewFinplayClass(classCode!)).toBeNull();
      expect(await metaverseAuth.quickJoinMetaverse({
        nickname: "테스트", gradeTrack: "high", classCode: classCode!,
      })).toMatchObject({ success: false });
      expect(await metaverseAuth.loginWithAccount({
        loginId: "test", password: "test", gradeTrack: "high", classCode: classCode!,
      })).toMatchObject({ success: false });
    }
    expect(await db.$count(schema.classes)).toBe(before);
    expect(await getSignedSession()).toBeNull();
  });

  it("rechecks rotated, expired and mismatched QR invitations after character setup", async () => {
    await deleteSession();
    const course = await createActiveMetaverseClass("QR 유효기간");
    const other = await createActiveMetaverseClass("다른 수업 QR");
    const first = await classes.generateQRToken(course.id);
    expect((await metaverseQR.verifyQRToken(first.qrToken!, course.id)).success).toBe(true);
    const fresh = await classes.generateQRToken(course.id);
    expect(await metaverseQR.createQRGuestSession(course.id, first.qrToken!, "이전 QR")).toMatchObject({ success: false });
    expect(await metaverseQR.createQRGuestSession(other.id, fresh.qrToken!, "다른 QR")).toMatchObject({ success: false });
    expect(await metaverseQR.createQRGuestSession("not-a-class", fresh.qrToken!, "잘못된 QR")).toMatchObject({ success: false });
    expect((await metaverseQR.verifyQRToken(fresh.qrToken!, course.id)).success).toBe(true);
    await db.update(schema.classes).set({ qrExpiresAt: new Date(Date.now() - 1) })
      .where(eq(schema.classes.id, course.id));
    expect(await metaverseQR.verifyQRToken(fresh.qrToken!, course.id))
      .toEqual({ success: false, reason: "expired_token" });
    expect(await metaverseQR.createQRGuestSession(course.id, fresh.qrToken!, "만료 QR")).toMatchObject({ success: false });
    expect(await db.$count(schema.guests, eq(schema.guests.classId, course.id))).toBe(0);
    expect(await getSignedSession()).toBeNull();
  });

  it("revokes the old class cookie when either the roster or the profile moves to another active class", async () => {
    const course = await createActiveMetaverseClass("기존 반");
    const other = await createActiveMetaverseClass("전입 반");
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "소속 검증", gradeTrack: "middle", classCode: course.code,
    })).success).toBe(true);
    const user = await getSession();
    if (!user) throw new Error("Expected an active student");
    const { profileId } = await metaverseGame.getTownState();
    const pending = (await instructorRound(course.id, profileId)).finish(OX_PAD_O);
    const rosterRow = eq(schema.guests.id, user.id);
    const profileRow = eq(schema.metaverseProfiles.guestId, user.id);
    await db.update(schema.guests).set({ classId: other.id }).where(rosterRow);
    expect(await getSession()).toBeNull();
    expect((await identity.GET()).status).toBe(403);
    await expect(metaverseGame.getTownState()).rejects.toThrow("NEXT_REDIRECT");
    await expect(atOxDeadline(pending)).rejects.toThrow("NEXT_REDIRECT");
    await db.update(schema.guests).set({ classId: course.id }).where(rosterRow);
    expect(await getSession()).toEqual(user);
    await db.update(schema.metaverseProfiles).set({ classId: other.id }).where(profileRow);
    expect(await getSession()).toBeNull();
    expect((await presence.GET()).status).toBe(401);
    await expect(metaverseGame.getNextQuiz("short")).rejects.toThrow("NEXT_REDIRECT");
    await expect(atOxDeadline(pending)).rejects.toThrow("NEXT_REDIRECT");
    expect(await db.$count(schema.metaverseQuizAttempts, eq(schema.metaverseQuizAttempts.profileId, profileId))).toBe(0);
    await deleteSession();
  });

  it("blocks retired invitations and signed cookies across town, roster, interaction and game actions without deleting history", async () => {
    const course = await createActiveMetaverseClass("기존 체험 기록");
    const qr = await classes.generateQRToken(course.id);
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "기존 참여자", gradeTrack: "high", classCode: course.code,
    })).success).toBe(true);
    const session = await getSession();
    const town = await metaverseGame.getTownState();
    const pending = (await instructorRound(course.id, town.profileId)).finish(OX_PAD_X);
    expect((await identity.GET()).status).toBe(200);
    const existing = await db.query.metaverseProfiles.findFirst({
      where: eq(schema.metaverseProfiles.id, town.profileId),
    });
    await db.update(schema.classes).set({ code: "OPEN" }).where(eq(schema.classes.id, course.id));
    expect(await getSignedSession()).toEqual(session);
    expect(await getSession()).toBeNull();
    expect(await metaverseQR.verifyQRToken(qr.qrToken!, course.id)).toMatchObject({ success: false });
    expect(await metaverseQR.createQRGuestSession(course.id, qr.qrToken!, "참여자")).toMatchObject({ success: false });
    expect(await metaverseAuth.quickJoinMetaverse({
      nickname: "참여자", gradeTrack: "high", classCode: " OPEN ",
    })).toMatchObject({ success: false });
    expect((await identity.GET()).status).toBe(403);
    expect((await presence.GET()).status).toBe(401);
    expect((await presence.POST(new Request("http://localhost/api/presence", {
      method: "POST", body: JSON.stringify({ x: 77, y: 84 }),
    }))).status).toBe(401);
    await expect(metaverseGame.getTownState()).rejects.toThrow("NEXT_REDIRECT");
    await expect(metaverseGame.getNextQuiz("ox")).rejects.toThrow("NEXT_REDIRECT");
    await expect(atOxDeadline(pending)).rejects.toThrow("NEXT_REDIRECT");
    await expect(metaverseGame.bankTransfer({ action: "deposit", amount: 1000 })).rejects.toThrow("NEXT_REDIRECT");
    expect(await db.query.metaverseProfiles.findFirst({
      where: eq(schema.metaverseProfiles.id, town.profileId),
    })).toEqual(existing);
    expect(await db.$count(schema.guests, eq(schema.guests.classId, course.id))).toBe(1);
    await deleteSession();
    await expect(atOxDeadline(pending)).rejects.toThrow("NEXT_REDIRECT");
    const historicalUser = await db.query.guests.findFirst({ where: eq(schema.guests.classId, course.id) });
    await db.update(schema.classes).set({ loginMethod: "account" }).where(eq(schema.classes.id, course.id));
    expect(await metaverseAuth.loginWithAccount({
      loginId: historicalUser!.loginId, password: historicalUser!.password,
      gradeTrack: "high", classCode: "OPEN",
    })).toMatchObject({ success: false });
    expect(await getSignedSession()).toBeNull();
  });

  it("preserves legacy course balances and interest rates on instructor code entry", async () => {
    const course = await createActiveMetaverseClass("기존 수업");
    const res = await metaverseAuth.quickJoinMetaverse({
      nickname: "고등지민",
      gradeTrack: "high",
      classCode: " " + course.code.toLowerCase() + " ",
      avatarColor: "#7c3aed",
    });
    expect(res.success).toBe(true);

    const state = await metaverseGame.getTownState();
    expect(state.nickname).toBe("고등지민");
    expect(state.classCode).toBe(course.code);
    expect(state.gradeTrack).toBe("high");
    expect(state.cash).toBe(500_000);
    expect(state.interestRate).toBe(0.08);

    // 황금 저금통(70,000원) 구매 → 이자율 8% -> 11% 영구 상승 검증!
    const buyPiggy = await metaverseGame.buyShopItem(GOLDEN_PIGGYBANK_ITEM_ID);
    expect(buyPiggy.success).toBe(true);
    if (buyPiggy.success) {
      expect(buyPiggy.state.interestRate).toBe(0.11);
      expect(buyPiggy.state.cash).toBe(430_000);
    }

    // 존재하지 않는 수업 코드 거부
    const badCode = await metaverseAuth.quickJoinMetaverse({
      nickname: "테스트",
      gradeTrack: "middle",
      classCode: "NOPE99",
    });
    expect(badCode.success).toBe(false);
    await deleteSession();
  });

  it("blocks cross-track quiz farming, cross-instructor tampering, ended-class writes, and validates room/flash-sale/account/cascade flows", async () => {
    const originalAdminId = admin.id;
    const mvClass = await createActiveMetaverseClass("보안검증 메타버스반");
    const qr = await classes.generateQRToken(mvClass.id);

    // 1. 강사 A 커스텀 문제 생성
    const quizA = await adminMetaverse.createMetaverseQuiz({
      gradeTrack: "elementary",
      quizType: "ox",
      category: "saving",
      prompt: "강사 A 전용 테스트 OX 문제입니다.",
      acceptedAnswersRaw: "O",
      explanation: "강사 A 해설입니다.",
      rewardAmount: 1000,
      classId: mvClass.id,
    });
    expect(quizA.success).toBe(true);
    if (!quizA.success || !quizA.data) throw new Error("quizA failed");

    // 2. 강사 B로 전환 → 강사 A 퀴즈 수정/삭제 및 강사 A 수업에 문제 주입 시도 모두 차단!
    const instructorBId = randomUUID();
    admin.id = instructorBId;
    try {
      const hijackUpdate = await adminMetaverse.updateMetaverseQuiz(quizA.data.id, {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "saving",
        prompt: "탈취 시도 문제입니다.",
        acceptedAnswersRaw: "X",
        explanation: "탈취 시도 해설",
        rewardAmount: 9999,
      });
      expect(hijackUpdate.success).toBe(false);

      const hijackDelete = await adminMetaverse.deleteMetaverseQuiz(quizA.data.id);
      expect(hijackDelete.success).toBe(false);

      const injectIntoClassA = await adminMetaverse.createMetaverseQuiz({
        gradeTrack: "elementary",
        quizType: "ox",
        category: "saving",
        prompt: "타 강사 수업 주입 시도 문제입니다.",
        acceptedAnswersRaw: "O",
        explanation: "차단되어야 함",
        rewardAmount: 500,
        classId: mvClass.id,
      });
      expect(injectIntoClassA.success).toBe(false);

      // 강사 B가 자기 커스텀 문제를 만든 뒤 updateMetaverseQuiz로 강사 A classId 주입 시도 → 차단!
      const quizB = await adminMetaverse.createMetaverseQuiz({
        gradeTrack: "elementary",
        quizType: "ox",
        category: "saving",
        prompt: "강사 B 정상 커스텀 문제입니다.",
        acceptedAnswersRaw: "O",
        explanation: "강사 B 해설",
        rewardAmount: 500,
      });
      expect(quizB.success).toBe(true);
      if (!quizB.success || !quizB.data) throw new Error("quizB failed");

      const moveToClassA = await adminMetaverse.updateMetaverseQuiz(quizB.data.id, {
        gradeTrack: "elementary",
        quizType: "ox",
        category: "saving",
        prompt: "강사 B가 강사 A 반으로 옮기려는 문제",
        acceptedAnswersRaw: "O",
        explanation: "차단되어야 함",
        rewardAmount: 500,
        classId: mvClass.id,
      });
      expect(moveToClassA.success).toBe(false);
    } finally {
      admin.id = originalAdminId;
    }

    // 3. 초등 학생 입장 후 타 학년(고등 트랙 2,800원) 퀴즈 직접 제출/힌트 차단!
    const joinRes = await metaverseQR.createQRGuestSession(
      mvClass.id,
      qr.qrToken!,
      "보안테스터",
      "elementary",
    );
    expect(joinRes.success).toBe(true);

    const allQuizzes = await adminMetaverse.getMetaverseQuizzes();
    if (!Array.isArray(allQuizzes)) throw new Error("Expected quiz list");
    const highQuiz = allQuizzes.find((q) => q.gradeTrack === "high");
    expect(highQuiz).toBeDefined();

    const farmAttempt = await metaverseGame.submitQuizAnswer({
      quizId: highQuiz!.id,
      answer: highQuiz!.acceptedAnswers[0]!,
    });
    expect(farmAttempt.success).toBe(false);

    const farmHint = await metaverseGame.useNewspaperHint(highQuiz!.id);
    expect(farmHint.success).toBe(false);

    // 4. 학년 트랙 전환 + 목표 저축 유효성 + 마이룸 잘못된 슬롯/중복 칸 차단 + 반짝 세일 구매
    const switchRes = await metaverseGame.switchGradeTrack("middle");
    expect(switchRes.success).toBe(true);
    if (switchRes.success) {
      expect(switchRes.state.gradeTrack).toBe("middle");
      expect(switchRes.state.interestRate).toBe(0.06);
    }

    expect(
      (await metaverseGame.updateSavingsGoal({ label: "", amount: 1000 })).success,
    ).toBe(false);
    expect(
      (await metaverseGame.updateSavingsGoal({ label: "자전거", amount: 100 })).success,
    ).toBe(false);
    const validGoal = await metaverseGame.updateSavingsGoal({
      label: "게이밍 의자",
      amount: 7500,
    });
    expect(validGoal.success).toBe(true);

    // 반짝 세일 구매 경로 테스트
    const stateBeforeSale = await metaverseGame.getTownState();
    await db
      .update(schema.metaverseProfiles)
      .set({
        pendingFlashSaleJson: {
          itemId: "furn-plant",
          itemName: "몬스테라 화분",
          originalPrice: 30_000,
          salePrice: 24_000,
          discountPercent: 20,
          headline: "반짝 20% 세일!",
          emoji: "🪴",
        },
      })
      .where(eq(schema.metaverseProfiles.id, stateBeforeSale.profileId));

    const buySale = await metaverseGame.respondToFlashSale("buy");
    expect(buySale.success).toBe(true);
    if (buySale.success) {
      expect(buySale.state.cash).toBe(76_000); // 100,000 - 24,000
      expect(buySale.state.report.impulseBuyCount).toBe(1);
      expect(buySale.state.pendingFlashSale).toBeNull();
    }

    // 마이룸 범위 초과 / 잘못된 슬롯 차단 vs 정상 배치 성공
    expect(
      (
        await metaverseGame.saveAvatarAndRoom({
          roomLayout: [{ itemId: "furn-plant", col: 6, row: 0 }],
        })
      ).success,
    ).toBe(false);
    expect(
      (
        await metaverseGame.saveAvatarAndRoom({
          equipped: { hat: "furn-plant" },
        })
      ).success,
    ).toBe(false);
    const validPlace = await metaverseGame.saveAvatarAndRoom({
      roomLayout: [{ itemId: "furn-plant", col: 2, row: 1 }],
    });
    expect(validPlace.success).toBe(true);
    if (validPlace.success) {
      expect(validPlace.state.roomLayout).toEqual([
        { itemId: "furn-plant", col: 2, row: 1 },
      ]);
    }

    // 5. 종료된 수업은 재입장과 모든 학생 요청을 차단하고 강사 리포트는 보존합니다.
    expect((await classes.updateClassStatus(mvClass.id, "ended")).success).toBe(true);
    expect((await metaverseQR.createQRGuestSession(mvClass.id, qr.qrToken!, "지각생", "middle")).success).toBe(false);
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "지각생", gradeTrack: "middle", classCode: mvClass.code,
    })).success).toBe(false);
    expect(await getSession()).toBeNull();
    await expect(metaverseGame.bankTransfer({ action: "deposit", amount: 500 })).rejects.toThrow("NEXT_REDIRECT");
    await expect(metaverseGame.buyShopItem(NEWSPAPER_ITEM_ID)).rejects.toThrow("NEXT_REDIRECT");
    await expect(metaverseGame.submitQuizAnswer({ quizId: quizA.data.id, answer: "O" })).rejects.toThrow("NEXT_REDIRECT");
    await expect(metaverseGame.getNextQuiz("ox")).rejects.toThrow("NEXT_REDIRECT");
    await expect(metaverseGame.getTownState()).rejects.toThrow("NEXT_REDIRECT");
    const report = await adminMetaverse.getMetaverseClassSummary(mvClass.id);
    if ("success" in report) throw new Error("Expected an instructor report");
    expect(report.students[0]!.report.totalAssets).toBe(76_000);

    // 6. 수업 삭제 시 메타버스 관련 모든 테이블 Cascade 정리 확인
    const delRes = await classes.deleteClass(mvClass.id);
    expect(delRes.success).toBe(true);
    const orphanProfiles = await db.query.metaverseProfiles.findMany({
      where: eq(schema.metaverseProfiles.classId, mvClass.id),
    });
    expect(orphanProfiles).toHaveLength(0);

    // 7. 계정 로그인 방식 메타버스 수업 verifyCredentials & 교차 프로그램 차단 검증
    const client = await clients.createClientAction(form({ name: "계정테스트기관" }));
    const manager = await managers.createManager(
      client.data.id,
      form({ name: "이강사", mobile_phone: "", email: "" }),
    );
    const acctClass = await classes.createClass(
      form({
        name: "계정형 메타버스반",
        metaverseProgram: JSON.stringify({ ...defaultProgram(), mapTheme: "yeouido", topics: ["invest"], startingCash: 2_000_000 }),
        managerId: manager.data.id,
        clientId: client.data.id,
        programType: "metaverse",
        loginMethod: "account",
        totalDays: 1,
        difficulty: "normal",
      }),
    );
    await classes.updateClassStatus(acctClass.data!.id, "active");
    const createdGuest = await adminUsers.createUser(
      form({
        name: "김계정",
        phone: "010-0000-0000",
        school_name: "테스트기업",
        grade: "성인",
        class_id: acctClass.data!.id,
      }),
    );
    expect("error" in createdGuest ? createdGuest.error : undefined).toBeUndefined();
    const guestRow = await db.query.guests.findFirst({
      where: eq(schema.guests.classId, acctClass.data!.id),
    });
    expect(guestRow).toBeDefined();
    expect(guestRow!.grade).toBe("성인");
    expect((await metaverseAuth.quickJoinMetaverse({
      nickname: "코드만입력", gradeTrack: "middle", classCode: acctClass.data!.code,
    })).success).toBe(false);

    // QR 가입은 account 방식 수업에서 차단
    expect(
      (
        await metaverseQR.createQRGuestSession(
          acctClass.data!.id,
          "invalid",
          "QR침입자",
          "middle",
        )
      ).success,
    ).toBe(false);

    // 정상 계정 검증 & 오답 비밀번호 차단
    const goodAuth = await verifyMetaverseAccount(
      guestRow!.loginId,
      guestRow!.password,
      acctClass.data!.code,
    );
    expect(goodAuth.success).toBe(true);

    const badAuth = await verifyMetaverseAccount(
      guestRow!.loginId,
      "wrong-pw",
      acctClass.data!.code,
    );
    expect(badAuth.success).toBe(false);

    const credentials = {
      loginId: guestRow!.loginId,
      password: guestRow!.password,
      classCode: acctClass.data!.code,
      gradeTrack: "middle",
    } as const;
    const equipped = {
      character: "char-male-c",
      appearance: { hair: "curls" },
    } as const;
    const loginOk = await metaverseAuth.loginWithAccount({
      ...credentials,
      equipped,
    });
    expect(loginOk.success).toBe(true);
    expect(await metaverseGame.getTownState()).toMatchObject({
      gradeTrack: "high", cash: 2_000_000, programLocked: true,
      program: { audience: "adult", topics: ["invest"], mapTheme: "yeouido" },
    });
    expect((await metaverseGame.bankTransfer({ action: "deposit", amount: 50_000 })).success).toBe(true);
    await db.update(schema.guests).set({ nickname: null }).where(eq(schema.guests.id, guestRow!.id));
    expect(await metaverseGame.getTownState()).toMatchObject({ equipped, nickname: "" });
    expect(await metaverseGame.saveAvatarAndRoom({ equipped })).toMatchObject({
      success: true, state: { nickname: "" },
    });
    await metaverseAuth.logoutMetaverse();
    const returning = await metaverseAuth.loginWithAccount({
      ...credentials,
      equipped: { character: "char-robot" },
    });
    expect(returning.success).toBe(true);
    expect(await metaverseGame.getTownState()).toMatchObject({
      equipped, cash: 1_950_000, savings: 50_000, program: { mapTheme: "yeouido" },
    });

    // 8. 강사 행정 편의성: 학년별 프리셋 팩 멱등 불러오기 + CSV 일괄 등록 + 상세 리포트 CSV 검증
    const preset1 = await adminMetaverse.importMetaverseQuizPresetPack({
      packId: "elementary_daily_pack",
      classId: acctClass.data!.id,
    });
    expect(preset1.success).toBe(true);
    if (preset1.success) {
      expect(preset1.insertedCount).toBe(8);
      expect(preset1.skippedCount).toBe(0);
    }

    // 동일 프리셋 재불러오기 시 8문항 모두 중복 스킵
    const preset2 = await adminMetaverse.importMetaverseQuizPresetPack({
      packId: "elementary_daily_pack",
      classId: acctClass.data!.id,
    });
    expect(preset2.success).toBe(true);
    if (preset2.success) {
      expect(preset2.insertedCount).toBe(0);
      expect(preset2.skippedCount).toBe(8);
    }

    // 커스텀 일괄 등록 & 중복 제외 검증
    const bulkRes = await adminMetaverse.bulkCreateMetaverseQuizzes({
      classId: acctClass.data!.id,
      items: [
        {
          gradeTrack: "middle",
          quizType: "ox",
          category: "saving",
          prompt: "일괄 등록 테스트 OX 문제입니다.",
          acceptedAnswersRaw: "O",
          explanation: "일괄 등록 테스트 해설입니다.",
          rewardAmount: 1000,
        },
        {
          gradeTrack: "middle",
          quizType: "ox",
          category: "saving",
          prompt: "일괄 등록 테스트 OX 문제입니다.",
          acceptedAnswersRaw: "O",
          explanation: "중복 문항은 자동 제외되어야 합니다.",
          rewardAmount: 1000,
        },
      ],
    });
    expect(bulkRes.success).toBe(true);
    if (bulkRes.success) {
      expect(bulkRes.insertedCount).toBe(1);
      expect(bulkRes.skippedCount).toBe(1);
    }

    // 상세 학급 리포트 CSV 포함 검증
    const summaryWithDetailed = await adminMetaverse.getMetaverseClassSummary(
      acctClass.data!.id,
    );
    expect("detailedCsvContent" in summaryWithDetailed).toBe(true);
    if ("detailedCsvContent" in summaryWithDetailed) {
      expect(summaryWithDetailed.detailedCsvContent.startsWith("\uFEFF")).toBe(
        true,
      );
      expect(summaryWithDetailed.detailedCsvContent).toContain("충동방어율(%)");
    }

    await deleteSession();
  });

  it("defaults older classes to campus and only accepts valid map changes before the lesson", async () => {
    const legacy = { audience: "teen", topics: ["save"], startingCash: 80_000, durationMinutes: 50 };
    expect(finplayMapTheme(null)).toBe("campus");
    expect(parseFinplayProgram(legacy)).toEqual(legacy);
    expect(finplayMapTheme(parseFinplayProgram(legacy))).toBe("campus");
    for (const mapTheme of [null, "", "other", ["campus"], 3]) {
      expect(parseFinplayProgram({ ...legacy, mapTheme })).toBeNull();
    }
    const client = await clients.createClientAction(form({ name: "금융교육센터" }));
    const manager = await managers.createManager(client.data.id, form({ name: "김강사", mobile_phone: "", email: "" }));
    const fields = {
      name: "수업 공간 선택", clientId: client.data.id, managerId: manager.data.id,
      programType: "metaverse", loginMethod: "qr", totalDays: 1,
    };
    const created = await classes.createClass(form({ ...fields, metaverseProgram: JSON.stringify(legacy) }));
    const id = created.data!.id;
    expect(created.data!.metaverseProgram).toEqual(legacy);
    const edit = (program: unknown) => classes.updateClass(id, form({ ...fields, metaverseProgram: JSON.stringify(program) }));
    const yeouido = { ...legacy, mapTheme: "yeouido" };
    expect((await edit(yeouido)).data?.metaverseProgram).toEqual(yeouido);
    expect((await edit({ ...legacy, mapTheme: "unknown" })).error?.metaverseProgram).toBeDefined();
    // An older form that omits the map must leave the selected space alone.
    expect((await edit(legacy)).data?.metaverseProgram).toEqual(yeouido);
    const campus = { ...legacy, mapTheme: "campus" };
    expect((await edit(campus)).data?.metaverseProgram).toEqual(campus);
    await classes.updateClassStatus(id, "active");
    expect((await edit(yeouido)).error).toBeDefined();
    expect((await metaverseAuth.previewFinplayClass(created.data!.code))?.program).toEqual(campus);
    await classes.updateClassStatus(id, "ended");
  });

  it("keeps instructor settings across class code and QR entry, quizzes and profile updates", async () => {
    const program: FinplayProgram = {
      ...defaultProgram(), topics: ["invest", "protect"], startingCash: 2_500_000, durationMinutes: 90, mapTheme: "yeouido",
    };
    const name = "기업 금융 워크숍";
    const { id, code } = await createActiveMetaverseClass(name, program);
    expect(await metaverseAuth.previewFinplayClass(code.toLowerCase())).toEqual({
      code, name, loginMethod: "qr", program,
    });
    const course = await db.query.classes.findFirst({ where: eq(schema.classes.id, id) });
    const fields = {
      name, managerId: course!.managerId, clientId: course!.clientId, programType: "metaverse",
      loginMethod: "qr", totalDays: 1,
    };
    const invalid = await classes.createClass(form({
      ...fields, metaverseProgram: JSON.stringify({ ...program, topics: ["save", "save"] }),
    }));
    expect(invalid.error?.metaverseProgram).toBeDefined();
    const locked = await classes.updateClass(id, form({
      ...fields, metaverseProgram: JSON.stringify(defaultProgram("teen")),
    }));
    expect(locked.error).toBeDefined();
    const join = await metaverseAuth.quickJoinMetaverse({
      classCode: code, nickname: "코드참여", gradeTrack: "elementary",
      ...{ mapTheme: "campus", selection: { audience: "elementary", topics: ["save"] } },
    });
    expect(join.success).toBe(true);
    const expected = { program, programLocked: true, gradeTrack: "high", cash: 2_500_000 };
    expect(await metaverseGame.getTownState()).toMatchObject(expected);
    expect((await metaverseGame.switchGradeTrack("middle")).success).toBe(false);
    expect(["credit", "investing"]).toContain((await metaverseGame.getNextQuiz("short"))?.category);
    expect(await metaverseGame.getNextQuiz("ox")).toBeNull();
    const quiz = schema.metaverseQuizzes;
    const other = await db.query.metaverseQuizzes.findFirst({
      where: and(eq(quiz.gradeTrack, "high"), eq(quiz.category, "saving"), like(quiz.slug, "fp2-%")),
    });
    expect((await metaverseGame.submitQuizAnswer({
      quizId: other!.id, answer: other!.acceptedAnswersJson[0]!,
    })).success).toBe(false);
    expect((await metaverseGame.buyShopItem(NEWSPAPER_ITEM_ID)).success).toBe(true);
    expect((await metaverseGame.useNewspaperHint(other!.id)).success).toBe(false);
    const qr = await classes.generateQRToken(id);
    expect(await metaverseQR.verifyQRToken(qr.qrToken!, id)).toMatchObject({ success: true, program });
    expect((await metaverseQR.createQRGuestSession(id, "invalid", "QR참여")).success).toBe(false);
    const equipped = { character: "char-female-f" } as const;
    const joined = await metaverseQR.createQRGuestSession(id, qr.qrToken!, "QR참여", "middle", "#1C8254", equipped);
    expect(joined.success).toBe(true);
    expect(await metaverseGame.getTownState()).toMatchObject({ ...expected, equipped, nickname: "QR참여" });
    const summary = await adminMetaverse.getMetaverseClassSummary(id);
    if ("success" in summary) throw new Error("Expected an instructor report");
    expect(summary.classData.metaverseProgram).toEqual(program);
    expect(summary.participantCount).toBe(2);
    expect(summary.csvContent).toContain("성인 · 돈 불리기 · 돈 지키기");
    expect(summary.detailedCsvContent).toContain("성인 · 돈 불리기 · 돈 지키기");
    await classes.updateClassStatus(id, "ended");
    expect(await metaverseAuth.previewFinplayClass(code)).toBeNull();
    expect((await readTownPage("ended")).oxAnswers).toEqual([]);
    await deleteSession();
  });

  it("applies the instructor's budget and topic across all twelve audience and topic combinations", async () => {
    for (const audience of FINPLAY_AUDIENCES) {
      const { gradeTrack, startingCash: cash } = AUDIENCE_META[audience];
      for (const topic of FINPLAY_TOPICS) {
        const program = { ...defaultProgram(audience), topics: [topic] };
        const { code, id } = await createActiveMetaverseClass(audience + topic, program);
        const joined = await metaverseAuth.quickJoinMetaverse({
          nickname: audience + topic, gradeTrack: "elementary", classCode: code,
        });
        expect(joined.success).toBe(true);
        expect(await metaverseGame.getTownState()).toMatchObject({
          gradeTrack, cash, program, programLocked: true,
        });
        const round = await instructorRound(id, (await metaverseGame.getTownState()).profileId);
        const issued = await db.query.metaverseQuizzes.findFirst({ where: eq(schema.metaverseQuizzes.id, round.id) });
        expect(issued?.category).toBe(TOPIC_META[topic].category);
        round.finish(PLAYER_SPAWN);
      }
    }
    await deleteSession();
  });
});
