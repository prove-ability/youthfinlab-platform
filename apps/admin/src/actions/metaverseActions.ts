"use server";

import {
  db,
  classes,
  guests,
  metaverseProfiles,
  metaverseQuizzes,
  metaverseQuizAttempts,
  metaverseItems,
  metaverseLedgerEntries,
} from "@repo/db";
import {
  buildDetailedClassReportCsv,
  buildFinancialReportFromAggregates,
  buildStudentsReportCsv,
  generateInitialHint,
  getItemById,
  getQuizPresetPackById,
  AUDIENCE_META,
  GRADE_TRACK_META,
  finplayMapTheme,
  programCategories,
  programTitle,
  MAX_CSV_QUIZ_UPLOAD_ROWS,
  parseAcceptedAnswersInput,
  SEED_METAVERSE_QUIZZES,
  type FinancialReport,
  type GradeTrack,
  type LiveOxAction,
  type LiveOxQuestion,
  type LiveOxRequest,
  type TeacherOxResponse,
  type LedgerAggregateRow,
  type QuizCategory,
  type QuizType,
} from "@repo/utils/metaverse";
import { PROGRAM_QUIZZES } from "@repo/utils/finplay-quizzes";
import { and, count, desc, eq, inArray, isNull, like, notLike, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withAuth } from "@/lib/safe-action";
import { requestTeacherOx, RetryableOxStatusError } from "../lib/teacher-ox-room";

function ownedMetaverseClass(userId: string) {
  return and(
    eq(classes.programType, "metaverse"),
    eq(classes.createdBy, userId),
  );
}

// 강사는 첫 참여자 입장 전에도 새 과정과 기존 수업 문항을 모두 검토할 수 있습니다.
async function ensureSeedMetaverseQuizzes() {
  await db
    .insert(metaverseQuizzes)
    .values(
      [...SEED_METAVERSE_QUIZZES, ...PROGRAM_QUIZZES].map((q) => ({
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

export const getMetaverseClasses = withAuth(async (user) => {
  const result = await db.query.classes.findMany({
    where: ownedMetaverseClass(user.id),
    with: {
      client: { columns: { id: true, name: true } },
      manager: { columns: { id: true, name: true } },
    },
    orderBy: (c, { desc: orderDesc }) => [orderDesc(c.createdAt)],
  });

  if (result.length === 0) return [];

  const classIds = result.map((c) => c.id);

  const [studentCounts, profileStats] = await Promise.all([
    db
      .select({ classId: guests.classId, count: count() })
      .from(guests)
      .where(inArray(guests.classId, classIds))
      .groupBy(guests.classId),
    db
      .select({
        classId: metaverseProfiles.classId,
        count: count(),
        avgAssets: sql<number>`COALESCE(AVG(${metaverseProfiles.cash} + ${metaverseProfiles.savings}), 0)`,
      })
      .from(metaverseProfiles)
      .where(inArray(metaverseProfiles.classId, classIds))
      .groupBy(metaverseProfiles.classId),
  ]);

  const studentMap = new Map(studentCounts.map((r) => [r.classId, r.count]));
  const profileMap = new Map(
    profileStats.map((r) => [
      r.classId,
      { count: r.count, avgAssets: Math.round(Number(r.avgAssets ?? 0)) },
    ]),
  );

  return result.map((cls) => ({
    ...cls,
    studentCount: studentMap.get(cls.id) ?? 0,
    participantCount: profileMap.get(cls.id)?.count ?? 0,
    avgAssets: profileMap.get(cls.id)?.avgAssets ?? 0,
  }));
});

export interface MetaverseStudentSummaryRow {
  profileId: string;
  guestId: string;
  nickname: string;
  gradeTrack: GradeTrack;
  programLabel: string;
  virtualDay: number;
  streak: number;
  report: FinancialReport;
  ownedItemCount: number;
  updatedAt: string;
}

// 소유권을 확인한 수업만 전달합니다. 현황판과 상세 보고서의 통계 계산을 공유합니다.
async function loadClassActivity(
  classData: Pick<typeof classes.$inferSelect, "id" | "metaverseProgram">,
) {
  const profiles = await db.query.metaverseProfiles.findMany({
    where: eq(metaverseProfiles.classId, classData.id),
    columns: {
      id: true,
      guestId: true,
      gradeTrack: true,
      metaverseProgram: true,
      cash: true,
      savings: true,
      virtualDay: true,
      streak: true,
      impulseBuyCount: true,
      resistedImpulseCount: true,
      updatedAt: true,
    },
    with: {
      guest: { columns: { nickname: true, name: true } },
      items: { columns: { itemId: true, quantity: true } },
    },
    orderBy: [desc(metaverseProfiles.updatedAt)],
  });

  const profileIds = profiles.map((p) => p.id);
  const ledgerAggByProfile = new Map<string, LedgerAggregateRow[]>();
  const attemptStatsByProfile = new Map<
    string,
    { total: number; correct: number }
  >();

  if (profileIds.length > 0) {
    // 원장/퀴즈 시도 전체 행을 가져오지 않고 DB SQL GROUP BY로 집계 (수만 행 → 수백 행)
    const [ledgerAggRows, attemptRows] = await db.batch([
      db
        .select({
          profileId: metaverseLedgerEntries.profileId,
          entryType: metaverseLedgerEntries.entryType,
          totalAbsAmount: sql<number>`COALESCE(SUM(ABS(${metaverseLedgerEntries.amount})), 0)`,
          entryCount: count(),
        })
        .from(metaverseLedgerEntries)
        .where(inArray(metaverseLedgerEntries.profileId, profileIds))
        .groupBy(
          metaverseLedgerEntries.profileId,
          metaverseLedgerEntries.entryType,
        ),
      db
        .select({
          profileId: metaverseQuizAttempts.profileId,
          totalCount: count(),
          correctCount: sql<number>`COUNT(*) FILTER (WHERE ${metaverseQuizAttempts.isCorrect} = true)`,
        })
        .from(metaverseQuizAttempts)
        .where(inArray(metaverseQuizAttempts.profileId, profileIds))
        .groupBy(metaverseQuizAttempts.profileId),
    ]);

    for (const row of ledgerAggRows) {
      const list = ledgerAggByProfile.get(row.profileId) ?? [];
      list.push({
        entryType: row.entryType,
        totalAbsAmount: Number(row.totalAbsAmount ?? 0),
        entryCount: Number(row.entryCount ?? 0),
      });
      ledgerAggByProfile.set(row.profileId, list);
    }

    for (const row of attemptRows) {
      attemptStatsByProfile.set(row.profileId, {
        total: Number(row.totalCount ?? 0),
        correct: Number(row.correctCount ?? 0),
      });
    }
  }

  const students: MetaverseStudentSummaryRow[] = profiles.map((p) => {
    const program = classData.metaverseProgram ?? p.metaverseProgram;
    const ownedItems = p.items;
    const attemptStats = attemptStatsByProfile.get(p.id) ?? {
      total: 0,
      correct: 0,
    };
    const report = buildFinancialReportFromAggregates({
      cash: p.cash,
      savings: p.savings,
      impulseBuyCount: p.impulseBuyCount,
      resistedImpulseCount: p.resistedImpulseCount,
      ledgerAggregates: ledgerAggByProfile.get(p.id) ?? [],
      ownedItems,
      totalQuizAttempts: attemptStats.total,
      correctQuizCount: attemptStats.correct,
    });

    return {
      profileId: p.id,
      guestId: p.guestId,
      nickname: p.guest?.nickname || p.guest?.name || "참여자",
      gradeTrack: p.gradeTrack,
      programLabel: program
        ? `${AUDIENCE_META[program.audience].label} · ${programTitle(program)}`
        : GRADE_TRACK_META[p.gradeTrack].shortLabel,
      virtualDay: p.virtualDay,
      streak: p.streak,
      report,
      ownedItemCount: ownedItems.reduce((sum, i) => sum + i.quantity, 0),
      updatedAt: p.updatedAt.toISOString(),
    };
  });

  const participantCount = students.length;
  let totalAssets = 0;
  let totalSavingsRate = 0;
  let totalQuizAccuracy = 0;
  const personaMap = new Map<
    string,
    { title: string; badge: string; count: number }
  >();
  for (const s of students) {
    totalAssets += s.report.totalAssets;
    totalSavingsRate += s.report.savingsRate;
    totalQuizAccuracy += s.report.quizAccuracy;
    const prev = personaMap.get(s.report.personaCode);
    if (prev) {
      prev.count += 1;
    } else {
      personaMap.set(s.report.personaCode, {
        title: s.report.personaTitle,
        badge: s.report.personaBadge,
        count: 1,
      });
    }
  }

  const average = (sum: number) =>
    participantCount > 0 ? Math.round(sum / participantCount) : 0;
  return {
    participantCount,
    avgTotalAssets: average(totalAssets),
    avgSavingsRate: average(totalSavingsRate),
    avgQuizAccuracy: average(totalQuizAccuracy),
    personaDistribution: Array.from(personaMap.entries()).map(
      ([code, info]) => ({ code, ...info }),
    ),
    students,
  };
}

const liveOxInput = z.object({
  classId: z.string().uuid(),
  action: z.enum(["status", "prepare", "start", "end"]),
  version: z.union([z.literal("idle"), z.string().uuid()]).optional(),
});

// Match the learner's grading rules. Only the internal room receives this pool.
async function liveOxQuestions(
  course: Pick<typeof classes.$inferSelect, "id" | "metaverseProgram">,
  userId: string,
  grade: GradeTrack,
): Promise<LiveOxQuestion[]> {
  const program = course.metaverseProgram;
  const q = metaverseQuizzes;
  const fetchQuestions = () => db.select({
    id: q.id, prompt: q.prompt, answers: q.acceptedAnswersJson,
    explanation: q.explanation, isCustom: q.isCustom, rewardAmount: q.rewardAmount,
  }).from(q).where(and(
    eq(q.isActive, true),
    eq(q.quizType, "ox"),
    eq(q.gradeTrack, grade),
    program ? inArray(q.category, programCategories(program)) : undefined,
    or(
      and(eq(q.isCustom, false), program
        ? like(q.slug, "fp2-%")
        : or(isNull(q.slug), notLike(q.slug, "fp2-%"))),
      and(eq(q.isCustom, true), eq(q.createdBy, userId),
        or(eq(q.classId, course.id), isNull(q.classId))),
    ),
  )).orderBy(desc(q.isCustom), desc(q.createdAt), q.id).limit(200);

  let rows = await fetchQuestions();
  if (rows.length < 200 && !rows.some((row) => !row.isCustom)) {
    await ensureSeedMetaverseQuizzes();
    rows = await fetchQuestions();
  }
  const questions: LiveOxQuestion[] = [];
  for (const { id, prompt, answers, explanation, rewardAmount } of rows) {
    const answer = answers[0];
    if (answers.length === 1 && (answer === "O" || answer === "X")) {
      questions.push({ id, prompt, answer, explanation, rewardAmount });
    }
  }
  return questions;
}

const runLiveOx = withAuth(async (
  user, classId: string, action: LiveOxAction, version?: string,
): Promise<TeacherOxResponse> => {
  if (!liveOxInput.safeParse({ classId, action, version }).success ||
      (action !== "status" && !version)) {
    return { success: false, message: "OX 진행 정보를 새로고침해 주세요." };
  }
  const course = await db.query.classes.findFirst({
    where: and(
      ownedMetaverseClass(user.id),
      eq(classes.id, classId),
      eq(classes.status, "active"),
      sql`upper(trim(${classes.code})) not in ('', 'OPEN')`,
    ),
    columns: { id: true, metaverseProgram: true },
  });
  if (!course) {
    return { success: false, message: "직접 개설한 진행 중인 핀플레이 수업에서만 사용할 수 있습니다." };
  }
  const request: LiveOxRequest = action === "status" ? { action } : { action, version };
  if (action === "prepare" || action === "start") {
    request.mapTheme = finplayMapTheme(course.metaverseProgram);
  }
  if (action === "start") {
    // Legacy classes allowed per-student grades. A single question must be
    // eligible for every participant, including those returning after a reload.
    const program = course.metaverseProgram;
    let grade: GradeTrack;
    if (program) grade = AUDIENCE_META[program.audience].gradeTrack;
    else {
      const tracks = await db.selectDistinct({ grade: metaverseProfiles.gradeTrack })
        .from(metaverseProfiles).where(eq(metaverseProfiles.classId, classId)).limit(2);
      if (!tracks[0]) return { success: false, message: "참여자가 입장한 뒤 시작해 주세요." };
      if (tracks.length > 1) {
        return { success: false, message: "이전 수업의 참여 코스가 서로 다릅니다. 같은 코스로 입장해야 함께 풀 수 있습니다." };
      }
      grade = tracks[0].grade;
    }
    request.questions = await liveOxQuestions(course, user.id, grade);
    if (!request.questions.length) {
      return { success: false, message: "이 수업의 교육 대상과 주제에 맞는 OX 문제가 없습니다." };
    }
  }
  return requestTeacherOx(course.id, request);
});

export async function controlLiveOx(
  classId: string, action: LiveOxAction, version?: string,
): Promise<TeacherOxResponse & { retryable?: true }> {
  try {
    const response = await runLiveOx(classId, action, version);
    if ("state" in response) return response;
    return { success: false, message: response.message ?? "다시 로그인해 주세요." };
  } catch (error) {
    const message = "실시간 OX에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.";
    if (action === "status" && error instanceof RetryableOxStatusError) {
      return { success: false, message, retryable: true };
    }
    return { success: false, message };
  }
}

export const getMetaverseLiveSummary = withAuth(
  async (user, classId: string) => {
    const classData = await db.query.classes.findFirst({
      where: and(eq(classes.id, classId), ownedMetaverseClass(user.id)),
      columns: { id: true, name: true, code: true, metaverseProgram: true },
    });
    if (!classData) {
      throw new Error("메타버스 수업을 찾을 수 없거나 접근 권한이 없습니다.");
    }

    const { students, ...stats } = await loadClassActivity(classData);
    return {
      classData,
      ...stats,
      students: students.map(
        ({ profileId, nickname, programLabel, virtualDay, report }) => ({
          profileId,
          nickname,
          programLabel: classData.metaverseProgram ? undefined : programLabel,
          virtualDay,
          report: {
            personaBadge: report.personaBadge,
            personaTitle: report.personaTitle,
            savingsRate: report.savingsRate,
            correctQuizCount: report.correctQuizCount,
            totalQuizAttempts: report.totalQuizAttempts,
            totalAssets: report.totalAssets,
          },
        }),
      ),
    };
  },
);

export const getMetaverseClassSummary = withAuth(
  async (user, classId: string) => {
    const classData = await db.query.classes.findFirst({
      where: and(eq(classes.id, classId), ownedMetaverseClass(user.id)),
      with: { client: true, manager: true },
    });
    if (!classData) {
      throw new Error("메타버스 수업을 찾을 수 없거나 접근 권한이 없습니다.");
    }

    const [studentCountRow, activity] = await Promise.all([
      db
        .select({ count: count() })
        .from(guests)
        .where(eq(guests.classId, classId)),
      loadClassActivity(classData),
    ]);
    const { students } = activity;
    const csvContent = buildStudentsReportCsv(
      students.map((s) => ({
        nickname: s.nickname,
        gradeTrack: s.programLabel,
        virtualDay: s.virtualDay,
        cash: s.report.cash,
        savings: s.report.savings,
        totalAssets: s.report.totalAssets,
        savingsRate: s.report.savingsRate,
        quizAccuracy: s.report.quizAccuracy,
        totalQuizAttempts: s.report.totalQuizAttempts,
        personaTitle: s.report.personaTitle,
      })),
    );

    const detailedCsvContent = buildDetailedClassReportCsv({
      className: classData.name,
      classCode: classData.code,
      exportedAtIso: new Date().toISOString(),
      rows: students.map((s) => ({
        nickname: s.nickname,
        gradeTrack: s.programLabel,
        virtualDay: s.virtualDay,
        cash: s.report.cash,
        savings: s.report.savings,
        totalAssets: s.report.totalAssets,
        totalEarned: s.report.totalEarned,
        totalWantSpent: s.report.totalWantSpent,
        totalAssetSpent: s.report.totalAssetSpent,
        totalInterestEarned: s.report.totalInterestEarned,
        savingsRate: s.report.savingsRate,
        assetRatio: s.report.assetRatio,
        quizAccuracy: s.report.quizAccuracy,
        totalQuizAttempts: s.report.totalQuizAttempts,
        impulseControlRate: s.report.impulseControlRate,
        ownedItemCount: s.ownedItemCount,
        personaTitle: s.report.personaTitle,
        updatedAt: s.updatedAt,
      })),
    });

    return {
      classData,
      studentCount: studentCountRow[0]?.count ?? 0,
      ...activity,
      csvContent,
      detailedCsvContent,
    };
  },
);

export const getMetaverseStudentDetail = withAuth(
  async (user, profileId: string) => {
    const profile = await db.query.metaverseProfiles.findFirst({
      where: eq(metaverseProfiles.id, profileId),
      with: {
        guest: { columns: { nickname: true, name: true } },
        class: { columns: { createdBy: true } },
      },
    });

    if (!profile || profile.class?.createdBy !== user.id) {
      return null;
    }

    const [itemRows, recentLedger, ledgerAggRows, attemptStatRows, recentAttempts] =
      await Promise.all([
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
          .limit(60),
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
        db.query.metaverseQuizAttempts.findMany({
          where: eq(metaverseQuizAttempts.profileId, profile.id),
          orderBy: [desc(metaverseQuizAttempts.createdAt)],
          limit: 30,
          with: {
            quiz: { columns: { prompt: true, quizType: true } },
          },
        }),
      ]);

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
      ownedItems: itemRows.map((i) => ({
        itemId: i.itemId,
        quantity: i.quantity,
      })),
      totalQuizAttempts: Number(attemptStats?.totalCount ?? 0),
      correctQuizCount: Number(attemptStats?.correctCount ?? 0),
    });

    return {
      profileId: profile.id,
      nickname: profile.guest?.nickname || profile.guest?.name || "참여자",
      gradeTrack: profile.gradeTrack,
      virtualDay: profile.virtualDay,
      streak: profile.streak,
      savingsGoalAmount: profile.savingsGoalAmount,
      savingsGoalLabel: profile.savingsGoalLabel,
      report,
      items: itemRows.map((owned) => {
        const def = getItemById(owned.itemId);
        return {
          itemId: owned.itemId,
          quantity: owned.quantity,
          name: def?.name ?? owned.itemId,
          kind: def?.kind ?? "want_cosmetic",
          emoji: def?.emoji ?? "🎁",
          price: def?.price ?? 0,
        };
      }),
      ledgerEntries: recentLedger.map((entry) => ({
        id: entry.id,
        entryType: entry.entryType,
        amount: entry.amount,
        balanceAfter: entry.balanceAfter,
        description: entry.description,
        virtualDay: entry.virtualDay,
        createdAt: entry.createdAt.toISOString(),
      })),
      recentAttempts: recentAttempts.map((a) => ({
        id: a.id,
        prompt: a.quiz?.prompt ?? "(삭제된 문제)",
        quizType: a.quiz?.quizType ?? "ox",
        submittedAnswer: a.submittedAnswer,
        isCorrect: a.isCorrect,
        rewardEarned: a.rewardEarned,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  },
);

const quizMutationSchema = z.object({
  gradeTrack: z.enum(["elementary", "middle", "high"]),
  quizType: z.enum(["ox", "short"]),
  category: z
    .enum(["allowance", "saving", "spending", "credit", "investing"])
    .default("allowance"),
  prompt: z.string().trim().min(5, "문제 내용은 최소 5자 이상 입력해 주세요.").max(500),
  acceptedAnswersRaw: z.string().trim().min(1, "정답을 입력해 주세요."),
  hintText: z.string().trim().max(200).optional().default(""),
  explanation: z.string().trim().min(5, "해설은 최소 5자 이상 입력해 주세요.").max(600),
  rewardAmount: z.coerce
    .number()
    .int()
    .min(100, "보상은 100원 이상이어야 합니다.")
    .max(50000, "보상은 50,000원 이하로 설정해 주세요."),
  classId: z.string().uuid().nullable().optional(),
});

export type MetaverseQuizInput = {
  gradeTrack: GradeTrack;
  quizType: QuizType;
  category: QuizCategory;
  prompt: string;
  acceptedAnswersRaw: string;
  hintText?: string;
  explanation: string;
  rewardAmount: number;
  classId?: string | null;
};

export const getMetaverseQuizzes = withAuth(
  async (
    user,
    filters?: { gradeTrack?: GradeTrack; quizType?: QuizType; classId?: string },
  ) => {
    const conditions = [
      eq(metaverseQuizzes.isActive, true),
      or(
        eq(metaverseQuizzes.isCustom, false),
        eq(metaverseQuizzes.createdBy, user.id),
      ),
    ];

    if (filters?.gradeTrack) {
      conditions.push(eq(metaverseQuizzes.gradeTrack, filters.gradeTrack));
    }
    if (filters?.quizType) {
      conditions.push(eq(metaverseQuizzes.quizType, filters.quizType));
    }
    if (filters?.classId) {
      conditions.push(eq(metaverseQuizzes.classId, filters.classId));
    }

    const queryQuizzes = () =>
      db.query.metaverseQuizzes.findMany({
        where: and(...conditions),
        with: {
          class: {
            columns: { id: true, name: true, code: true },
          },
        },
        orderBy: [
          desc(metaverseQuizzes.isCustom),
          desc(metaverseQuizzes.createdAt),
        ],
      });

    let rows = await queryQuizzes();
    // 기본 시드 문제가 없는 초기 DB일 때만 지연 시드 (평소 불필요한 COUNT 왕복 0회)
    const seeds = rows.filter((r) => !r.isCustom);
    if (!filters?.classId && (!seeds.some((r) => r.slug?.startsWith("fp2-")) ||
        !seeds.some((r) => !r.slug?.startsWith("fp2-")))) {
      await ensureSeedMetaverseQuizzes();
      rows = await queryQuizzes();
    }

    return rows.map((row) => ({
      id: row.id,
      classId: row.classId,
      className: row.class?.name ?? null,
      gradeTrack: row.gradeTrack,
      quizType: row.quizType,
      category: row.category,
      prompt: row.prompt,
      acceptedAnswers: row.acceptedAnswersJson,
      legacySeed: !row.isCustom && !row.slug?.startsWith("fp2-"),
      hintText: row.hintText,
      explanation: row.explanation,
      rewardAmount: row.rewardAmount,
      isCustom: row.isCustom,
      createdAt: row.createdAt.toISOString(),
    }));
  },
);

async function verifyOwnedClassAccess(
  userId: string,
  classId: string | null | undefined,
): Promise<boolean> {
  if (!classId) return true;
  const targetClass = await db.query.classes.findFirst({
    where: and(eq(classes.id, classId), ownedMetaverseClass(userId)),
    columns: { id: true },
  });
  return Boolean(targetClass);
}

function normalizeQuizSubmission(data: z.infer<typeof quizMutationSchema>):
  | { ok: true; acceptedAnswers: string[]; computedHint: string }
  | { ok: false; error: string } {
  const acceptedAnswers =
    data.quizType === "ox"
      ? [data.acceptedAnswersRaw.trim().toUpperCase()]
      : parseAcceptedAnswersInput(data.acceptedAnswersRaw);

  if (
    data.quizType === "ox" &&
    acceptedAnswers[0] !== "O" &&
    acceptedAnswers[0] !== "X"
  ) {
    return { ok: false, error: "OX 퀴즈 정답은 O 또는 X여야 합니다." };
  }
  const firstAnswer = acceptedAnswers[0];
  if (!firstAnswer) {
    return { ok: false, error: "허용 정답을 최소 1개 이상 입력해 주세요." };
  }

  const computedHint =
    data.hintText ||
    (data.quizType === "short" ? generateInitialHint(firstAnswer) : "");

  return { ok: true, acceptedAnswers, computedHint };
}

export const createMetaverseQuiz = withAuth(
  async (user, input: MetaverseQuizInput) => {
    const parsed = quizMutationSchema.safeParse(input);
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      return { success: false as const, error: firstErr ?? "입력 값을 확인해 주세요." };
    }

    const data = parsed.data;
    if (!(await verifyOwnedClassAccess(user.id, data.classId))) {
      return { success: false as const, error: "선택한 메타버스 수업에 대한 권한이 없습니다." };
    }

    const normalized = normalizeQuizSubmission(data);
    if (!normalized.ok) {
      return { success: false as const, error: normalized.error };
    }

    const [created] = await db
      .insert(metaverseQuizzes)
      .values({
        classId: data.classId ?? null,
        createdBy: user.id,
        gradeTrack: data.gradeTrack,
        quizType: data.quizType,
        category: data.category,
        prompt: data.prompt,
        acceptedAnswersJson: normalized.acceptedAnswers,
        hintText: normalized.computedHint,
        explanation: data.explanation,
        rewardAmount: data.rewardAmount,
        isCustom: true,
        isActive: true,
      })
      .returning();

    revalidatePath("/protected/metaverse/quizzes");
    return { success: true as const, data: created };
  },
);

export const updateMetaverseQuiz = withAuth(
  async (user, quizId: string, input: MetaverseQuizInput) => {
    const existing = await db.query.metaverseQuizzes.findFirst({
      where: and(
        eq(metaverseQuizzes.id, quizId),
        eq(metaverseQuizzes.isCustom, true),
        eq(metaverseQuizzes.createdBy, user.id),
      ),
    });
    if (!existing) {
      return {
        success: false as const,
        error: "수정할 수 있는 커스텀 퀴즈를 찾을 수 없습니다.",
      };
    }

    const parsed = quizMutationSchema.safeParse(input);
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      return { success: false as const, error: firstErr ?? "입력 값을 확인해 주세요." };
    }

    const data = parsed.data;
    if (!(await verifyOwnedClassAccess(user.id, data.classId))) {
      return {
        success: false as const,
        error: "선택한 메타버스 수업에 대한 권한이 없습니다.",
      };
    }

    const normalized = normalizeQuizSubmission(data);
    if (!normalized.ok) {
      return { success: false as const, error: normalized.error };
    }

    const [updated] = await db
      .update(metaverseQuizzes)
      .set({
        classId: data.classId ?? null,
        gradeTrack: data.gradeTrack,
        quizType: data.quizType,
        category: data.category,
        prompt: data.prompt,
        acceptedAnswersJson: normalized.acceptedAnswers,
        hintText: normalized.computedHint,
        explanation: data.explanation,
        rewardAmount: data.rewardAmount,
      })
      .where(eq(metaverseQuizzes.id, quizId))
      .returning();

    revalidatePath("/protected/metaverse/quizzes");
    return { success: true as const, data: updated };
  },
);

export const deleteMetaverseQuiz = withAuth(async (user, quizId: string) => {
  const existing = await db.query.metaverseQuizzes.findFirst({
    where: and(
      eq(metaverseQuizzes.id, quizId),
      eq(metaverseQuizzes.isCustom, true),
      eq(metaverseQuizzes.createdBy, user.id),
    ),
  });

  if (!existing) {
    return {
      success: false as const,
      error: "삭제할 수 있는 커스텀 퀴즈를 찾을 수 없습니다.",
    };
  }

  await db.delete(metaverseQuizzes).where(eq(metaverseQuizzes.id, quizId));
  revalidatePath("/protected/metaverse/quizzes");
  return { success: true as const };
});

async function insertBatchCustomQuizzes(
  userId: string,
  classId: string | null,
  rawItems: readonly MetaverseQuizInput[],
) {
  if (rawItems.length === 0) {
    return {
      success: false as const,
      error: "등록할 문제가 없습니다.",
    };
  }
  if (rawItems.length > MAX_CSV_QUIZ_UPLOAD_ROWS) {
    return {
      success: false as const,
      error: `한 번에 최대 ${MAX_CSV_QUIZ_UPLOAD_ROWS}문항까지 일괄 등록할 수 있습니다.`,
    };
  }

  if (!(await verifyOwnedClassAccess(userId, classId))) {
    return {
      success: false as const,
      error: "선택한 메타버스 수업에 대한 권한이 없습니다.",
    };
  }

  const normalizedRows: Array<{
    classId: string | null;
    createdBy: string;
    gradeTrack: GradeTrack;
    quizType: QuizType;
    category: QuizCategory;
    prompt: string;
    acceptedAnswersJson: string[];
    hintText: string;
    explanation: string;
    rewardAmount: number;
    isCustom: boolean;
    isActive: boolean;
  }> = [];

  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i];
    const parsed = quizMutationSchema.safeParse({
      ...item,
      classId,
    });
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      return {
        success: false as const,
        error: `${i + 1}번째 문항 오류: ${firstErr ?? "입력 값을 확인해 주세요."}`,
      };
    }

    const normalized = normalizeQuizSubmission(parsed.data);
    if (!normalized.ok) {
      return {
        success: false as const,
        error: `${i + 1}번째 문항 오류: ${normalized.error}`,
      };
    }

    normalizedRows.push({
      classId,
      createdBy: userId,
      gradeTrack: parsed.data.gradeTrack,
      quizType: parsed.data.quizType,
      category: parsed.data.category,
      prompt: parsed.data.prompt,
      acceptedAnswersJson: normalized.acceptedAnswers,
      hintText: normalized.computedHint,
      explanation: parsed.data.explanation,
      rewardAmount: parsed.data.rewardAmount,
      isCustom: true,
      isActive: true,
    });
  }

  // 동일 범위(강사 + 수업)의 기존 커스텀 문항 중복 자동 건너뛰기
  const existingPrompts = await db
    .select({ prompt: metaverseQuizzes.prompt })
    .from(metaverseQuizzes)
    .where(
      and(
        eq(metaverseQuizzes.createdBy, userId),
        eq(metaverseQuizzes.isCustom, true),
        eq(metaverseQuizzes.isActive, true),
        classId
          ? eq(metaverseQuizzes.classId, classId)
          : isNull(metaverseQuizzes.classId),
      ),
    );

  const seenPrompts = new Set(existingPrompts.map((r) => r.prompt.trim()));
  const toInsert: typeof normalizedRows = [];
  let skippedCount = 0;

  for (const row of normalizedRows) {
    const key = row.prompt.trim();
    if (seenPrompts.has(key)) {
      skippedCount += 1;
      continue;
    }
    seenPrompts.add(key);
    toInsert.push(row);
  }

  const inserted =
    toInsert.length > 0
      ? await db.insert(metaverseQuizzes).values(toInsert).returning()
      : [];

  revalidatePath("/protected/metaverse/quizzes");
  return {
    success: true as const,
    insertedCount: inserted.length,
    skippedCount,
    data: inserted,
  };
}

export const bulkCreateMetaverseQuizzes = withAuth(
  async (
    user,
    input: { classId?: string | null; items: MetaverseQuizInput[] },
  ) => {
    return insertBatchCustomQuizzes(user.id, input.classId ?? null, input.items);
  },
);

export const importMetaverseQuizPresetPack = withAuth(
  async (user, input: { packId: string; classId?: string | null }) => {
    const pack = getQuizPresetPackById(input.packId);
    if (!pack) {
      return {
        success: false as const,
        error: "선택한 학년별 프리셋 팩을 찾을 수 없습니다.",
      };
    }

    const items: MetaverseQuizInput[] = pack.items.map((q) => ({
      gradeTrack: q.gradeTrack,
      quizType: q.quizType,
      category: q.category,
      prompt: q.prompt,
      acceptedAnswersRaw: q.acceptedAnswers.join(", "),
      hintText: q.hintText,
      explanation: q.explanation,
      rewardAmount: q.rewardAmount,
      classId: input.classId ?? null,
    }));

    return insertBatchCustomQuizzes(user.id, input.classId ?? null, items);
  },
);
