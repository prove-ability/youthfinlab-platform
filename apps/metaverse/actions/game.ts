"use server";

import {
  db,
  dbWithTransaction,
  classes,
  guests,
  metaverseProfiles,
  metaverseQuizzes,
  metaverseQuizAttempts,
  metaverseItems,
  metaverseLedgerEntries,
} from "@repo/db";
import {
  buildFinancialReportFromAggregates,
  calculateInterestRate,
  calculateQuizReward,
  detectOxPad,
  generateInitialHint,
  getItemById,
  GOLDEN_PIGGYBANK_ITEM_ID,
  parseFinplayProgram,
  programCategories,
  type FinplayProgram,
  type FinplayTopic,
  gradeQuizAnswer,
  INSURANCE_ITEM_ID,
  isFreeAvatarOptionForSlot,
  MAX_SAVINGS_GOAL,
  NEWSPAPER_ITEM_ID,
  QUIZZES_PER_VIRTUAL_DAY,
  resolveDayAdvance,
  sanitizeFreeAvatarEquipped,
  SEED_METAVERSE_QUIZZES,
  validateBankTransfer,
  validateItemPurchase,
  type DayAdvanceResult,
  type EquippedCosmetics,
  type FinancialReport,
  type FlashSaleOffer,
  type GradeTrack,
  type LedgerEntryDto,
  type OwnedItemDto,
  type Point2D,
  type PublicQuizDto,
  type QuizType,
  type RoomPlacement,
} from "@repo/utils/metaverse";
import { PROGRAM_QUIZZES } from "@repo/utils/finplay-quizzes";
import { and, count, desc, eq, getTableColumns, inArray, isNull, like, notLike, or, sql } from "drizzle-orm";
import { initialFinplayProfile } from "../lib/program-entry";
import { z } from "zod";
import { withAuth } from "@/lib/with-auth";
import { avatarInputSchema } from "../lib/avatar-input";
import { issueClassOxRound, validClassOxRound, type ClassOxRound } from "../lib/class-ox";

export type TownQuiz = PublicQuizDto & { classRound?: ClassOxRound };

export interface TownStateDto {
  profileId: string;
  nickname: string;
  className: string;
  classCode: string;
  classStatus: "setting" | "active" | "ended";
  gradeTrack: GradeTrack;
  program: FinplayProgram | null;
  programLocked: boolean;
  cash: number;
  savings: number;
  principalDeposited: number;
  savingsGoalAmount: number;
  savingsGoalLabel: string;
  virtualDay: number;
  quizzesSinceDay: number;
  quizzesPerDay: number;
  streak: number;
  interestRate: number;
  avatarColor: string;
  equipped: EquippedCosmetics;
  roomLayout: RoomPlacement[];
  ownedItems: OwnedItemDto[];
  ledgerEntries: LedgerEntryDto[];
  pendingFlashSale: FlashSaleOffer | null;
  report: FinancialReport;
}

type DbTransaction = Parameters<
  Parameters<typeof dbWithTransaction.transaction>[0]
>[0];

type ProfileRow = typeof metaverseProfiles.$inferSelect;
type PlayerProfile = ProfileRow & { nickname: string | null };
type QuizRow = typeof metaverseQuizzes.$inferSelect;

interface KnownClassMeta {
  name: string;
  code: string;
  status: "setting" | "active" | "ended";
}

/**
 * 쓰기 트랜잭션 공용 가드:
 * 1) SELECT ... FOR UPDATE 로 프로필 행 잠금 (동시 클릭/이중 지출 차단)
 * 2) 소속 수업 상태가 'active'인지 검증 (종료된 수업에서의 거래·퀴즈 차단)
 * 3) 이후 상태 조립 시 classes 재조회를 생략할 수 있도록 수업 메타 함께 반환
 */
async function lockActiveProfileForWrite(
  tx: DbTransaction,
  guestId: string,
): Promise<
  | {
      ok: true;
      profile: PlayerProfile;
      classOwnerId: string;
      classMeta: KnownClassMeta;
    }
  | { ok: false; error: string }
> {
  const [profile] = await tx
    .select()
    .from(metaverseProfiles)
    .where(eq(metaverseProfiles.guestId, guestId))
    .for("update");

  if (!profile) {
    return { ok: false, error: "프로필을 찾을 수 없습니다." };
  }

  const [course] = await tx
    .select({
      nickname: guests.nickname,
      name: classes.name,
      code: classes.code,
      status: classes.status,
      createdBy: classes.createdBy,
      programType: classes.programType,
    })
    .from(classes)
    .innerJoin(guests, eq(guests.id, profile.guestId))
    .where(eq(classes.id, profile.classId));

  if (!course || course.programType !== "metaverse") {
    return { ok: false, error: "유효한 메타버스 수업이 아닙니다." };
  }

  if (course.status !== "active") {
    return {
      ok: false,
      error: "종료되었거나 비활성화된 세션입니다. 금융 리포트만 확인할 수 있어요.",
    };
  }

  return {
    ok: true,
    profile: { ...profile, nickname: course.nickname },
    classOwnerId: course.createdBy,
    classMeta: {
      name: course.name,
      code: course.code,
      status: course.status,
    },
  };
}

/**
 * 퀴즈 접근 권한 검증 (타 학년 고액 보상 파밍 및 타 수업/타 강사 커스텀 문제 무단 접근 차단).
 */
function isQuizAccessibleToStudent(
  quiz: QuizRow,
  profile: PlayerProfile,
  classOwnerId: string,
): boolean {
  if (!quiz.isActive) return false;
  if (quiz.gradeTrack !== profile.gradeTrack) return false;
  if (profile.metaverseProgram && !programCategories(profile.metaverseProgram).includes(quiz.category)) return false;
  if (!quiz.isCustom) return Boolean(quiz.slug?.startsWith("fp2-")) === Boolean(profile.metaverseProgram);
  if (quiz.classId === profile.classId) return true;
  if (quiz.classId === null && quiz.createdBy === classOwnerId) return true;
  return false;
}

async function ensureSeedQuizzes(program: FinplayProgram | null) {
  const seeds = program ? PROGRAM_QUIZZES : SEED_METAVERSE_QUIZZES;
  await db
    .insert(metaverseQuizzes)
    .values(
      seeds.map((q) => ({
        slug: q.slug,
        gradeTrack: q.gradeTrack,
        quizType: q.quizType,
        category: q.category,
        prompt: q.prompt,
        acceptedAnswersJson: q.acceptedAnswers,
        hintText: q.hintText,
        explanation: q.explanation,
        rewardAmount: q.rewardAmount,
        isCustom: false,
        isActive: true,
      })),
    )
    .onConflictDoNothing({ target: metaverseQuizzes.slug });
}

/**
 * 이미 확보된 프로필과 수업 메타로 TownStateDto 조립.
 * 쓰기 트랜잭션 직후 중복되는 profiles+guests+classes JOIN 왕복을 제거합니다.
 */
async function loadTownStateFromKnownProfile(
  profile: PlayerProfile,
  classMeta: KnownClassMeta,
): Promise<TownStateDto> {
  // 독립적인 네 조회를 Neon HTTP 요청 한 건에 담는다. 원장 상세는 최근 50건만 전송한다.
  const [itemRows, recentLedger, ledgerAggRows, attemptStatRows] =
    await db.batch([
      db
        .select({
          itemId: metaverseItems.itemId,
          quantity: metaverseItems.quantity,
        })
        .from(metaverseItems)
        .where(eq(metaverseItems.profileId, profile.id)),
      db
        .select({
          id: metaverseLedgerEntries.id,
          entryType: metaverseLedgerEntries.entryType,
          amount: metaverseLedgerEntries.amount,
          balanceAfter: metaverseLedgerEntries.balanceAfter,
          description: metaverseLedgerEntries.description,
          virtualDay: metaverseLedgerEntries.virtualDay,
          createdAt: metaverseLedgerEntries.createdAt,
        })
        .from(metaverseLedgerEntries)
        .where(eq(metaverseLedgerEntries.profileId, profile.id))
        .orderBy(desc(metaverseLedgerEntries.createdAt))
        .limit(50),
      db
        .select({
          entryType: metaverseLedgerEntries.entryType,
          totalAbsAmount: sql<number>`COALESCE(SUM(ABS(${metaverseLedgerEntries.amount})), 0)`,
          entryCount: count(),
        })
        .from(metaverseLedgerEntries)
        .where(eq(metaverseLedgerEntries.profileId, profile.id))
        .groupBy(metaverseLedgerEntries.entryType),
      db
        .select({
          totalCount: count(),
          correctCount: sql<number>`COUNT(*) FILTER (WHERE ${metaverseQuizAttempts.isCorrect} = true)`,
        })
        .from(metaverseQuizAttempts)
        .where(eq(metaverseQuizAttempts.profileId, profile.id)),
    ]);

  const ownedItems: OwnedItemDto[] = itemRows
    .filter((i) => i.quantity > 0)
    .map((i) => ({ itemId: i.itemId, quantity: i.quantity }));

  const hasPiggy = ownedItems.some(
    (i) => i.itemId === GOLDEN_PIGGYBANK_ITEM_ID && i.quantity > 0,
  );
  const interestRate = calculateInterestRate(profile.gradeTrack, hasPiggy);

  const attemptStats = attemptStatRows[0];
  const report = buildFinancialReportFromAggregates({
    cash: profile.cash,
    savings: profile.savings,
    impulseBuyCount: profile.impulseBuyCount,
    resistedImpulseCount: profile.resistedImpulseCount,
    ledgerAggregates: ledgerAggRows.map((row) => ({
      entryType: row.entryType,
      totalAbsAmount: Number(row.totalAbsAmount ?? 0),
      entryCount: Number(row.entryCount ?? 0),
    })),
    ownedItems,
    totalQuizAttempts: Number(attemptStats?.totalCount ?? 0),
    correctQuizCount: Number(attemptStats?.correctCount ?? 0),
  });

  const equipped: EquippedCosmetics = profile.equippedJson ?? {};
  const roomLayout: RoomPlacement[] = profile.roomLayoutJson ?? [];
  const pendingFlashSale: FlashSaleOffer | null =
    profile.pendingFlashSaleJson ?? null;

  return {
    profileId: profile.id,
    nickname: profile.nickname?.trim() ?? "",
    className: classMeta.name,
    classCode: classMeta.code,
    classStatus: classMeta.status,
    gradeTrack: profile.gradeTrack,
    program: profile.metaverseProgram,
    programLocked: Boolean(profile.metaverseProgram) && classMeta.code !== "OPEN",
    cash: profile.cash,
    savings: profile.savings,
    principalDeposited: profile.principalDeposited,
    savingsGoalAmount: profile.savingsGoalAmount,
    savingsGoalLabel: profile.savingsGoalLabel,
    virtualDay: profile.virtualDay,
    quizzesSinceDay: profile.quizzesSinceDay,
    quizzesPerDay: QUIZZES_PER_VIRTUAL_DAY,
    streak: profile.streak,
    interestRate,
    avatarColor: profile.avatarColor,
    equipped,
    roomLayout,
    ownedItems,
    ledgerEntries: recentLedger.map((e) => ({
      id: e.id,
      entryType: e.entryType,
      amount: e.amount,
      balanceAfter: e.balanceAfter,
      description: e.description,
      virtualDay: e.virtualDay,
      createdAt: e.createdAt.toISOString(),
    })),
    pendingFlashSale,
    report,
  };
}

async function loadTownStateForGuest(
  guestId: string,
  classId: string,
): Promise<TownStateDto> {
  let profile = await db.query.metaverseProfiles.findFirst({
    where: eq(metaverseProfiles.guestId, guestId),
    with: {
      guest: { columns: { nickname: true } },
      class: { columns: { name: true, code: true, status: true } },
    },
  });

  if (!profile) {
    const course = await db.query.classes.findFirst({
      where: and(eq(classes.id, classId), eq(classes.programType, "metaverse")),
      columns: { metaverseProgram: true },
    });
    if (!course) throw new Error("수업을 찾을 수 없습니다.");
    await db
      .insert(metaverseProfiles)
      .values({
        guestId,
        classId,
        ...initialFinplayProfile(course.metaverseProgram, "elementary"),
      })
      .onConflictDoNothing({ target: metaverseProfiles.guestId });

    profile = await db.query.metaverseProfiles.findFirst({
      where: eq(metaverseProfiles.guestId, guestId),
      with: {
        guest: { columns: { nickname: true } },
        class: { columns: { name: true, code: true, status: true } },
      },
    });
  }

  if (!profile) {
    throw new Error("메타버스 프로필을 불러올 수 없습니다.");
  }

  return loadTownStateFromKnownProfile(
    { ...profile, nickname: profile.guest?.nickname ?? null },
    {
      name: profile.class?.name ?? "핀플레이",
      code: profile.class?.code ?? "OPEN",
      status: profile.class?.status ?? "active",
    },
  );
}

export const getTownState = withAuth(async (user) => {
  return loadTownStateForGuest(user.id, user.classId);
});

// 외부 문제 ID를 명시적으로 참조하는 서브쿼리. 프로필별 정답 목록 전체를 전송하지 않는다.
function alreadySolvedBy(profileId: string) {
  const correctAttempt = db
    .select({ one: sql`1` })
    .from(metaverseQuizAttempts)
    .where(and(
      eq(metaverseQuizAttempts.profileId, profileId),
      eq(metaverseQuizAttempts.quizId, metaverseQuizzes.id),
      eq(metaverseQuizAttempts.isCorrect, true),
    ));
  return sql<boolean>`exists (${correctAttempt})`;
}

/**
 * 다음 문제 출제 (정답·해설·힌트 절대 미노출 — 서버 권위형).
 * 매 요청마다 불필요한 시드 COUNT 왕복을 피하고, 기본 퀴즈가 비어 있을 때만 지연 시드합니다.
 */
export const getNextQuiz = withAuth(
  async (
    user,
    quizType: QuizType,
    excludeQuizId?: string,
  ): Promise<TownQuiz | null> => {
    const profile = await db.query.metaverseProfiles.findFirst({
      where: eq(metaverseProfiles.guestId, user.id),
      columns: { id: true, classId: true, gradeTrack: true, metaverseProgram: true },
      with: {
        class: { columns: { status: true, createdBy: true, code: true } },
      },
    });
    if (!profile) throw new Error("프로필을 찾을 수 없습니다.");
    if (profile.class?.status !== "active") return null;

    const classOwnerId = profile.class.createdBy;
    const quizWhere = and(
      eq(metaverseQuizzes.isActive, true),
      eq(metaverseQuizzes.gradeTrack, profile.gradeTrack),
      eq(metaverseQuizzes.quizType, quizType),
      profile.metaverseProgram
        ? inArray(metaverseQuizzes.category, programCategories(profile.metaverseProgram))
        : undefined,
      or(
        and(
          eq(metaverseQuizzes.isCustom, false),
          profile.metaverseProgram
            ? like(metaverseQuizzes.slug, "fp2-%")
            : or(isNull(metaverseQuizzes.slug), notLike(metaverseQuizzes.slug, "fp2-%")),
        ),
        eq(metaverseQuizzes.classId, profile.classId),
        and(
          isNull(metaverseQuizzes.classId),
          eq(metaverseQuizzes.createdBy, classOwnerId),
        ),
      ),
    );

    const fetchCandidates = () =>
      db
        .select({
          id: metaverseQuizzes.id,
          gradeTrack: metaverseQuizzes.gradeTrack,
          quizType: metaverseQuizzes.quizType,
          prompt: metaverseQuizzes.prompt,
          rewardAmount: metaverseQuizzes.rewardAmount,
          category: metaverseQuizzes.category,
          isCustom: metaverseQuizzes.isCustom,
          alreadySolved: alreadySolvedBy(profile.id),
        })
        .from(metaverseQuizzes)
        .where(quizWhere);

    let candidates = await fetchCandidates();
    if (!candidates.some((q) => !q.isCustom)) {
      await ensureSeedQuizzes(profile.metaverseProgram);
      candidates = await fetchCandidates();
    }

    if (candidates.length === 0) return null;

    const filtered =
      candidates.length > 1 && excludeQuizId
        ? candidates.filter((q) => q.id !== excludeQuizId)
        : candidates;

    const unsolved = filtered.filter((q) => !q.alreadySolved);
    const pool = unsolved.length > 0 ? unsolved : filtered;
    const customPool = pool.filter((q) => q.isCustom);
    const pickPool = customPool.length > 0 ? customPool : pool;
    const picked = pickPool[Math.floor(Math.random() * pickPool.length)];
    if (!picked) return null;

    return {
      id: picked.id,
      gradeTrack: picked.gradeTrack,
      quizType: picked.quizType,
      prompt: picked.prompt,
      rewardAmount: picked.rewardAmount,
      category: picked.category,
      isCustom: picked.isCustom,
      alreadySolved: picked.alreadySolved,
      ...(picked.quizType === "ox" && profile.class.code !== "OPEN"
        ? { classRound: issueClassOxRound(profile.id, picked.id) }
        : {}),
    };
  },
);

/**
 * 경제신문 아이템 1개 소모 → 서버에서 힌트 반환.
 */
export const useNewspaperHint = withAuth(async (user, quizId: string) => {
  return dbWithTransaction.transaction(async (tx) => {
    const locked = await lockActiveProfileForWrite(tx, user.id);
    if (!locked.ok) {
      return { success: false as const, error: locked.error };
    }
    const { profile, classOwnerId } = locked;

    const [quiz, newspaper] = await Promise.all([
      tx.query.metaverseQuizzes.findFirst({
        where: eq(metaverseQuizzes.id, quizId),
      }),
      tx.query.metaverseItems.findFirst({
        where: and(
          eq(metaverseItems.profileId, profile.id),
          eq(metaverseItems.itemId, NEWSPAPER_ITEM_ID),
        ),
      }),
    ]);
    if (
      !quiz ||
      !isQuizAccessibleToStudent(
        quiz,
        profile,
        classOwnerId,
      )
    ) {
      return {
        success: false as const,
        error: "현재 트랙/수업에서 접근할 수 없는 퀴즈입니다.",
      };
    }

    if (!newspaper || newspaper.quantity < 1) {
      return {
        success: false as const,
        error: "보유한 경제신문이 없습니다. 상점에서 구매해 보세요!",
      };
    }

    const remaining = newspaper.quantity - 1;
    if (remaining > 0) {
      await tx
        .update(metaverseItems)
        .set({ quantity: remaining })
        .where(eq(metaverseItems.id, newspaper.id));
    } else {
      await tx.delete(metaverseItems).where(eq(metaverseItems.id, newspaper.id));
    }

    const hintText =
      quiz.hintText ||
      (quiz.quizType === "short"
        ? generateInitialHint(quiz.acceptedAnswersJson[0] ?? "")
        : "문장 속 핵심 금융 개념이 맞는지 차분히 다시 읽어보세요!");

    return {
      success: true as const,
      hintText,
      remainingNewspapers: remaining,
    };
  });
});

export interface SubmitQuizResult {
  success: true;
  classPad?: "O" | "X" | null;
  isCorrect: boolean;
  correctAnswerDisplay: string;
  explanation: string;
  rewardEarned: number;
  streakBonus: number;
  isReviewReward: boolean;
  dayAdvance: DayAdvanceResult | null;
  state: TownStateDto;
}

/**
 * 서버 권위형 퀴즈 채점 + 보상 지급 + 3문항 완료 시 가상 하루(Day +1) 자동 정산.
 */
export const submitQuizAnswer = withAuth(
  async (
    user,
    input: { quizId: string; usedHint?: boolean } & (
      | { answer: string; classRound?: never; position?: never }
      | { classRound: ClassOxRound; position: Point2D; answer?: never }
    ),
  ): Promise<SubmitQuizResult | { success: false; error: string }> => {
    const answer = typeof input.answer === "string" ? input.answer.trim() : "";
    if (!input.classRound && !answer) {
      return { success: false, error: "답안을 입력하거나 선택해 주세요." };
    }

    const outcome = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) {
        return { ok: false as const, error: locked.error };
      }
      const { profile, classOwnerId } = locked;

      // 프로필 잠금을 잡은 후 조회해야 동시 제출에서도 복습 보상이 적용된다.
      const [quiz] = await tx
        .select({
          ...getTableColumns(metaverseQuizzes),
          alreadySolved: alreadySolvedBy(profile.id),
        })
        .from(metaverseQuizzes)
        .where(eq(metaverseQuizzes.id, input.quizId));
      if (
        !quiz ||
        !isQuizAccessibleToStudent(
          quiz,
          profile,
          classOwnerId,
        )
      ) {
        return {
          ok: false as const,
          error: "현재 트랙/수업에서 제출할 수 없는 퀴즈입니다.",
        };
      }

      const classroomOx = quiz.quizType === "ox" && locked.classMeta.code !== "OPEN";
      let classPad: "O" | "X" | null | undefined;
      if (classroomOx) {
        if (
          input.answer !== undefined || !input.classRound ||
          !validClassOxRound(input.classRound, profile.id, quiz.id) ||
          !input.position || !Number.isFinite(input.position.x) || !Number.isFinite(input.position.y)
        ) {
          return { ok: false as const, error: "수업 OX는 시간이 끝나면 발판 위치로 채점합니다." };
        }
        // The profile row is already locked. Replaying after a lost response
        // must never increment the day, attempt count or cash a second time.
        const previous = await tx.query.metaverseQuizAttempts.findFirst({
          where: and(eq(metaverseQuizAttempts.id, input.classRound.id),
            eq(metaverseQuizAttempts.profileId, profile.id), eq(metaverseQuizAttempts.quizId, quiz.id)),
          columns: { submittedAnswer: true, isCorrect: true, rewardEarned: true },
        });
        if (previous) {
          const submitted = previous.submittedAnswer;
          classPad = submitted === "O" || submitted === "X" ? submitted : null;
          return {
            ok: true as const, classPad,
            isCorrect: previous.isCorrect, rewardEarned: previous.rewardEarned,
            correctAnswerDisplay: quiz.acceptedAnswersJson[0] ?? "", explanation: quiz.explanation,
            streakBonus: 0, isReviewReward: false, dayAdvance: null,
            updatedProfile: profile, classMeta: locked.classMeta,
          };
        }
        classPad = detectOxPad(input.position);
      } else if (input.classRound || !answer) {
        return { ok: false as const, error: "답안을 입력하거나 선택해 주세요." };
      }

      const trimmedAnswer = classroomOx ? classPad ?? "" : answer;
      const isCorrect = gradeQuizAnswer(
        quiz.quizType,
        trimmedAnswer,
        quiz.acceptedAnswersJson,
      );

      const rewardInfo = calculateQuizReward({
        baseReward: quiz.rewardAmount,
        isCorrect,
        previousStreak: profile.streak,
        alreadySolvedCorrectly: quiz.alreadySolved,
      });

      let nextCash = profile.cash + rewardInfo.rewardEarned;
      let nextSavings = profile.savings;
      let nextVirtualDay = profile.virtualDay;
      let nextQuizzesSinceDay = profile.quizzesSinceDay + 1;
      let nextPendingFlashSale = profile.pendingFlashSaleJson;

      const ledgerBatch: Array<typeof metaverseLedgerEntries.$inferInsert> = [];

      if (rewardInfo.rewardEarned > 0) {
        const label =
          quiz.quizType === "ox" ? "OX 광장 퀴즈 정답" : "단답 퀴즈 센터 정답";
        ledgerBatch.push({
          profileId: profile.id,
          entryType: "quiz_reward",
          amount: rewardInfo.rewardEarned,
          balanceAfter: nextCash,
          description: rewardInfo.isReviewReward
            ? `${label} (복습 보상)`
            : rewardInfo.streakBonus > 0
              ? `${label} (${rewardInfo.nextStreak}연속 보너스 포함)`
              : label,
          virtualDay: nextVirtualDay,
        });
      }

      let dayAdvance: DayAdvanceResult | null = null;
      let insuranceMutation: Promise<unknown> | null = null;

      if (nextQuizzesSinceDay >= QUIZZES_PER_VIRTUAL_DAY) {
        nextQuizzesSinceDay = 0;

        const ownedRows = await tx
          .select({
            id: metaverseItems.id,
            itemId: metaverseItems.itemId,
            quantity: metaverseItems.quantity,
          })
          .from(metaverseItems)
          .where(eq(metaverseItems.profileId, profile.id));

        const hasPiggy = ownedRows.some(
          (i) => i.itemId === GOLDEN_PIGGYBANK_ITEM_ID && i.quantity > 0,
        );
        const insuranceRow = ownedRows.find(
          (i) => i.itemId === INSURANCE_ITEM_ID && i.quantity > 0,
        );

        dayAdvance = resolveDayAdvance({
          gradeTrack: profile.gradeTrack,
          currentVirtualDay: profile.virtualDay,
          cash: nextCash,
          savings: nextSavings,
          principalDeposited: profile.principalDeposited,
          hasGoldenPiggyBank: hasPiggy,
          insuranceCount: insuranceRow?.quantity ?? 0,
          ownedItemIds: ownedRows
            .filter((i) => i.quantity > 0)
            .map((i) => i.itemId),
        });

        nextVirtualDay = dayAdvance.newVirtualDay;

        if (dayAdvance.interestEarned > 0) {
          nextSavings += dayAdvance.interestEarned;
          ledgerBatch.push({
            profileId: profile.id,
            entryType: "interest",
            amount: dayAdvance.interestEarned,
            balanceAfter: nextSavings,
            description: `Day ${nextVirtualDay} 유스핀 은행 이자 (${Math.round(dayAdvance.interestRateApplied * 100)}%)`,
            virtualDay: nextVirtualDay,
          });
        }

        if (dayAdvance.unexpectedEvent) {
          if (dayAdvance.unexpectedEvent.protectedByInsurance && insuranceRow) {
            const left = insuranceRow.quantity - 1;
            insuranceMutation =
              left > 0
                ? tx
                    .update(metaverseItems)
                    .set({ quantity: left })
                    .where(eq(metaverseItems.id, insuranceRow.id))
                : tx
                    .delete(metaverseItems)
                    .where(eq(metaverseItems.id, insuranceRow.id));

            ledgerBatch.push({
              profileId: profile.id,
              entryType: "insurance_saved",
              amount: 0,
              balanceAfter: nextCash,
              description: `생활 보험권 방어: ${dayAdvance.unexpectedEvent.title} (${dayAdvance.unexpectedEvent.cost.toLocaleString("ko-KR")}원 절약)`,
              virtualDay: nextVirtualDay,
            });
          } else {
            const actualCost = Math.min(nextCash, dayAdvance.unexpectedEvent.cost);
            nextCash -= actualCost;
            ledgerBatch.push({
              profileId: profile.id,
              entryType: "unexpected_expense",
              amount: -actualCost,
              balanceAfter: nextCash,
              description: `돌발 지출: ${dayAdvance.unexpectedEvent.title}`,
              virtualDay: nextVirtualDay,
            });
          }
        }

        if (dayAdvance.flashSale) {
          nextPendingFlashSale = dayAdvance.flashSale;
        }
      }

      // 독립적인 쓰기 쿼리들을 배치 INSERT + 병렬 실행해 DB 왕복 최소화
      const writeOps: Promise<unknown>[] = [
        tx.insert(metaverseQuizAttempts).values({
          ...(input.classRound ? { id: input.classRound.id } : {}),
          profileId: profile.id,
          quizId: quiz.id,
          submittedAnswer: trimmedAnswer.slice(0, 120) || "미선택",
          isCorrect,
          rewardEarned: rewardInfo.rewardEarned,
          usedHint: Boolean(input.usedHint),
        }),
        tx
          .update(metaverseProfiles)
          .set({
            cash: nextCash,
            savings: nextSavings,
            virtualDay: nextVirtualDay,
            quizzesSinceDay: nextQuizzesSinceDay,
            streak: rewardInfo.nextStreak,
            pendingFlashSaleJson: nextPendingFlashSale,
          })
          .where(eq(metaverseProfiles.id, profile.id)),
      ];

      if (ledgerBatch.length > 0) {
        writeOps.push(tx.insert(metaverseLedgerEntries).values(ledgerBatch));
      }
      if (insuranceMutation) {
        writeOps.push(insuranceMutation);
      }
      await Promise.all(writeOps);

      return {
        ok: true as const,
        classPad,
        isCorrect,
        correctAnswerDisplay: quiz.acceptedAnswersJson[0] ?? "",
        explanation: quiz.explanation,
        rewardEarned: rewardInfo.rewardEarned,
        streakBonus: rewardInfo.streakBonus,
        isReviewReward: rewardInfo.isReviewReward,
        dayAdvance,
        updatedProfile: {
          ...profile,
          cash: nextCash,
          savings: nextSavings,
          virtualDay: nextVirtualDay,
          quizzesSinceDay: nextQuizzesSinceDay,
          streak: rewardInfo.nextStreak,
          pendingFlashSaleJson: nextPendingFlashSale,
        },
        classMeta: locked.classMeta,
      };
    });

    if (!outcome.ok) {
      return { success: false, error: outcome.error };
    }

    const state = await loadTownStateFromKnownProfile(
      outcome.updatedProfile,
      outcome.classMeta,
    );
    return {
      success: true,
      classPad: outcome.classPad,
      isCorrect: outcome.isCorrect,
      correctAnswerDisplay: outcome.correctAnswerDisplay,
      explanation: outcome.explanation,
      rewardEarned: outcome.rewardEarned,
      streakBonus: outcome.streakBonus,
      isReviewReward: outcome.isReviewReward,
      dayAdvance: outcome.dayAdvance,
      state,
    };
  },
);

export const bankTransfer = withAuth(
  async (
    user,
    input: { action: "deposit" | "withdraw"; amount: number },
  ): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return { ok: false as const, error: locked.error };
      const { profile, classMeta } = locked;

      const check = validateBankTransfer({
        action: input.action,
        amount: input.amount,
        cash: profile.cash,
        savings: profile.savings,
      });
      if (!check.ok) return { ok: false as const, error: check.error };

      const nextCash =
        input.action === "deposit"
          ? profile.cash - check.amount
          : profile.cash + check.amount;
      const nextSavings =
        input.action === "deposit"
          ? profile.savings + check.amount
          : profile.savings - check.amount;
      const nextPrincipal =
        input.action === "deposit"
          ? profile.principalDeposited + check.amount
          : Math.max(0, profile.principalDeposited - check.amount);

      await Promise.all([
        tx
          .update(metaverseProfiles)
          .set({
            cash: nextCash,
            savings: nextSavings,
            principalDeposited: nextPrincipal,
          })
          .where(eq(metaverseProfiles.id, profile.id)),
        tx.insert(metaverseLedgerEntries).values({
          profileId: profile.id,
          entryType: input.action,
          amount: input.action === "deposit" ? -check.amount : check.amount,
          balanceAfter: nextCash,
          description:
            input.action === "deposit"
              ? "유스핀 은행 저축 입금"
              : "유스핀 은행 저축 출금",
          virtualDay: profile.virtualDay,
        }),
      ]);

      return {
        ok: true as const,
        updatedProfile: {
          ...profile,
          cash: nextCash,
          savings: nextSavings,
          principalDeposited: nextPrincipal,
        },
        classMeta,
      };
    });

    if (!result.ok) {
      return { success: false, error: result.error };
    }

    const state = await loadTownStateFromKnownProfile(
      result.updatedProfile,
      result.classMeta,
    );
    return { success: true, state };
  },
);

const goalSchema = z.object({
  label: z.string().trim().min(1, "목표 이름을 입력해 주세요.").max(40),
  amount: z.coerce
    .number()
    .int()
    .min(500, "목표 금액은 500원 이상이어야 합니다.")
    .max(MAX_SAVINGS_GOAL, "목표 금액은 1,000만 원 이하여야 합니다."),
});

export const updateSavingsGoal = withAuth(
  async (
    user,
    input: { label: string; amount: number },
  ): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const parsed = goalSchema.safeParse(input);
    if (!parsed.success) {
      const err = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      return { success: false, error: err ?? "목표 설정을 확인해 주세요." };
    }

    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return { ok: false as const, error: locked.error };

      await tx
        .update(metaverseProfiles)
        .set({
          savingsGoalLabel: parsed.data.label,
          savingsGoalAmount: parsed.data.amount,
        })
        .where(eq(metaverseProfiles.id, locked.profile.id));

      return {
        ok: true as const,
        updatedProfile: {
          ...locked.profile,
          savingsGoalLabel: parsed.data.label,
          savingsGoalAmount: parsed.data.amount,
        },
        classMeta: locked.classMeta,
      };
    });

    if (!result.ok) {
      return { success: false, error: result.error };
    }

    const state = await loadTownStateFromKnownProfile(
      result.updatedProfile,
      result.classMeta,
    );
    return { success: true, state };
  },
);

export const buyShopItem = withAuth(
  async (
    user,
    itemId: string,
  ): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const item = getItemById(itemId);
    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return { ok: false as const, error: locked.error };
      const { profile, classMeta } = locked;

      const owned = await tx.query.metaverseItems.findFirst({
        where: and(
          eq(metaverseItems.profileId, profile.id),
          eq(metaverseItems.itemId, itemId),
        ),
        columns: { id: true, quantity: true },
      });

      const check = validateItemPurchase({
        item,
        cash: profile.cash,
        ownedQuantity: owned?.quantity ?? 0,
      });
      if (!check.ok || !item) {
        return {
          ok: false as const,
          error: check.ok ? "아이템 오류" : check.error,
        };
      }

      const nextCash = profile.cash - check.finalPrice;
      await Promise.all([
        tx
          .update(metaverseProfiles)
          .set({ cash: nextCash })
          .where(eq(metaverseProfiles.id, profile.id)),
        owned
          ? tx
              .update(metaverseItems)
              .set({ quantity: owned.quantity + 1 })
              .where(eq(metaverseItems.id, owned.id))
          : tx.insert(metaverseItems).values({
              profileId: profile.id,
              itemId: item.id,
              quantity: 1,
            }),
        tx.insert(metaverseLedgerEntries).values({
          profileId: profile.id,
          entryType: item.kind === "asset_tool" ? "buy_asset" : "buy_want",
          amount: -check.finalPrice,
          balanceAfter: nextCash,
          description:
            item.kind === "asset_tool"
              ? `[자산] ${item.name} 구매`
              : `[꾸미기] ${item.name} 구매`,
          virtualDay: profile.virtualDay,
        }),
      ]);

      return {
        ok: true as const,
        updatedProfile: { ...profile, cash: nextCash },
        classMeta,
      };
    });

    if (!result.ok) {
      return { success: false, error: result.error };
    }

    const state = await loadTownStateFromKnownProfile(
      result.updatedProfile,
      result.classMeta,
    );
    return { success: true, state };
  },
);

/**
 * 서버가 발급한 반짝 한정 세일 유혹에 대한 응답 (충동구매 vs 절제).
 */
export const respondToFlashSale = withAuth(
  async (
    user,
    decision: "buy" | "resist",
  ): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return { ok: false as const, error: locked.error };
      const { profile, classMeta } = locked;

      const offer = profile.pendingFlashSaleJson;
      if (!offer) {
        return { ok: false as const, error: "진행 중인 반짝 세일이 없습니다." };
      }

      if (decision === "resist") {
        const nextResisted = profile.resistedImpulseCount + 1;
        await tx
          .update(metaverseProfiles)
          .set({
            pendingFlashSaleJson: null,
            resistedImpulseCount: nextResisted,
          })
          .where(eq(metaverseProfiles.id, profile.id));
        return {
          ok: true as const,
          updatedProfile: {
            ...profile,
            pendingFlashSaleJson: null,
            resistedImpulseCount: nextResisted,
          },
          classMeta,
        };
      }

      const item = getItemById(offer.itemId);
      const owned = await tx.query.metaverseItems.findFirst({
        where: and(
          eq(metaverseItems.profileId, profile.id),
          eq(metaverseItems.itemId, offer.itemId),
        ),
        columns: { id: true, quantity: true },
      });

      const check = validateItemPurchase({
        item,
        cash: profile.cash,
        ownedQuantity: owned?.quantity ?? 0,
        discountPercent: offer.discountPercent,
      });
      if (!check.ok || !item) {
        return {
          ok: false as const,
          error: check.ok ? "세일 아이템 오류" : check.error,
        };
      }

      const nextCash = profile.cash - check.finalPrice;
      const nextImpulseBuy = profile.impulseBuyCount + 1;
      await Promise.all([
        tx
          .update(metaverseProfiles)
          .set({
            cash: nextCash,
            pendingFlashSaleJson: null,
            impulseBuyCount: nextImpulseBuy,
          })
          .where(eq(metaverseProfiles.id, profile.id)),
        owned
          ? tx
              .update(metaverseItems)
              .set({ quantity: owned.quantity + 1 })
              .where(eq(metaverseItems.id, owned.id))
          : tx.insert(metaverseItems).values({
              profileId: profile.id,
              itemId: item.id,
              quantity: 1,
            }),
        tx.insert(metaverseLedgerEntries).values({
          profileId: profile.id,
          entryType: "impulse_buy",
          amount: -check.finalPrice,
          balanceAfter: nextCash,
          description: `[반짝 세일 충동소비] ${item.name} (${offer.discountPercent}% 할인)`,
          virtualDay: profile.virtualDay,
        }),
      ]);

      return {
        ok: true as const,
        updatedProfile: {
          ...profile,
          cash: nextCash,
          pendingFlashSaleJson: null,
          impulseBuyCount: nextImpulseBuy,
        },
        classMeta,
      };
    });

    if (!result.ok) {
      return { success: false, error: result.error };
    }

    const state = await loadTownStateFromKnownProfile(
      result.updatedProfile,
      result.classMeta,
    );
    return { success: true, state };
  },
);

const saveRoomSchema = avatarInputSchema.extend({
  roomLayout: z
    .array(
      z.object({
        itemId: z.string(),
        col: z.number().int().min(0).max(5),
        row: z.number().int().min(0).max(3),
      }),
    )
    .max(24)
    .optional(),
});

/**
 * 아바타 치장 및 마이룸 배치 저장 (실제 보유 아이템 여부 서버 검증 + 행 잠금).
 */
export const saveAvatarAndRoom = withAuth(
  async (
    user,
    input: {
      avatarColor?: string;
      equipped?: EquippedCosmetics;
      roomLayout?: RoomPlacement[];
    },
  ): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const parsed = saveRoomSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "저장 형식이 올바르지 않습니다." };
    }

    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return { ok: false as const, error: locked.error };
      const { profile, classMeta } = locked;

      const needsOwnershipCheck = Boolean(parsed.data.roomLayout);
      let ownedIds = new Set<string>();
      if (needsOwnershipCheck) {
        const ownedRows = await tx
          .select({
            itemId: metaverseItems.itemId,
            quantity: metaverseItems.quantity,
          })
          .from(metaverseItems)
          .where(eq(metaverseItems.profileId, profile.id));
        ownedIds = new Set(
          ownedRows.filter((i) => i.quantity > 0).map((i) => i.itemId),
        );
      }

      // 아바타 스타일(캐릭터·헤어·의상·모자·안경·펫)은 100% 무료 자유 장착 (유효 카탈로그 ID만 검증)
      let nextEquipped: EquippedCosmetics = profile.equippedJson;
      if (parsed.data.equipped) {
        const slots = [
          "character",
          "hair",
          "hat",
          "eyewear",
          "outfit",
          "pet",
        ] as const;
        for (const slot of slots) {
          const itemId = parsed.data.equipped[slot];
          if (!itemId) continue;
          if (!isFreeAvatarOptionForSlot(slot, itemId)) {
            return {
              ok: false as const,
              error: "존재하지 않는 아바타 스타일 아이템입니다.",
            };
          }
        }
        nextEquipped = sanitizeFreeAvatarEquipped(parsed.data.equipped);
      }

      let nextLayout = profile.roomLayoutJson;
      if (parsed.data.roomLayout) {
        const usedCells = new Set<string>();
        const usedItems = new Set<string>();
        for (const placement of parsed.data.roomLayout) {
          const def = getItemById(placement.itemId);
          if (
            !def ||
            def.kind !== "want_furniture" ||
            !ownedIds.has(placement.itemId)
          ) {
            return {
              ok: false as const,
              error: "보유하지 않은 가구는 마이룸에 배치할 수 없습니다.",
            };
          }
          const cellKey = `${placement.col},${placement.row}`;
          if (usedCells.has(cellKey) || usedItems.has(placement.itemId)) {
            return {
              ok: false as const,
              error: "같은 칸이나 중복 가구는 배치할 수 없습니다.",
            };
          }
          usedCells.add(cellKey);
          usedItems.add(placement.itemId);
        }
        nextLayout = parsed.data.roomLayout;
      }

      const nextAvatarColor = parsed.data.avatarColor ?? profile.avatarColor;
      await tx
        .update(metaverseProfiles)
        .set({
          avatarColor: nextAvatarColor,
          equippedJson: nextEquipped,
          roomLayoutJson: nextLayout,
        })
        .where(eq(metaverseProfiles.id, profile.id));

      return {
        ok: true as const,
        updatedProfile: {
          ...profile,
          avatarColor: nextAvatarColor,
          equippedJson: nextEquipped,
          roomLayoutJson: nextLayout,
        },
        classMeta,
      };
    });

    if (!result.ok) {
      return { success: false, error: result.error };
    }

    const state = await loadTownStateFromKnownProfile(
      result.updatedProfile,
      result.classMeta,
    );
    return { success: true, state };
  },
);

const gradeTrackSchema = z.enum(["elementary", "middle", "high"]);

export const switchFinplayTopics = withAuth(
  async (user, topics: FinplayTopic[]): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return locked;
      if (locked.classMeta.code !== "OPEN" || !locked.profile.metaverseProgram) {
        return { ok: false as const, error: "수업 주제는 강사가 설정합니다." };
      }
      const program = parseFinplayProgram({ ...locked.profile.metaverseProgram, topics });
      if (!program) return { ok: false as const, error: "체험 주제를 확인해 주세요." };
      await tx.update(metaverseProfiles)
        .set({ metaverseProgram: program })
        .where(eq(metaverseProfiles.id, locked.profile.id));
      return { ...locked, profile: { ...locked.profile, metaverseProgram: program } };
    });
    if (!result.ok) return { success: false, error: result.error };
    return { success: true, state: await loadTownStateFromKnownProfile(result.profile, result.classMeta) };
  },
);

export const switchGradeTrack = withAuth(
  async (
    user,
    gradeTrack: GradeTrack,
  ): Promise<
    { success: true; state: TownStateDto } | { success: false; error: string }
  > => {
    const parsed = gradeTrackSchema.safeParse(gradeTrack);
    if (!parsed.success) {
      return { success: false, error: "참여 코스를 다시 선택해 주세요." };
    }

    const result = await dbWithTransaction.transaction(async (tx) => {
      const locked = await lockActiveProfileForWrite(tx, user.id);
      if (!locked.ok) return { ok: false as const, error: locked.error };

      if (locked.profile.metaverseProgram) {
        return { ok: false as const, error: "입장한 교육 대상은 변경할 수 없습니다." };
      }
      await tx
        .update(metaverseProfiles)
        .set({ gradeTrack: parsed.data })
        .where(eq(metaverseProfiles.id, locked.profile.id));

      return {
        ok: true as const,
        updatedProfile: { ...locked.profile, gradeTrack: parsed.data },
        classMeta: locked.classMeta,
      };
    });

    if (!result.ok) {
      return { success: false, error: result.error };
    }

    const state = await loadTownStateFromKnownProfile(
      result.updatedProfile,
      result.classMeta,
    );
    return { success: true, state };
  },
);
