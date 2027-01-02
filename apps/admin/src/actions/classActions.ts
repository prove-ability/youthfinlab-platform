"use server";
import { prepareMarketScenario } from "../lib/prepare-market-scenario";
import { finishFinplay, notifyFinplayEnded } from "../lib/finish-finplay";
import { keepClosureAlive } from "../lib/teacher-ox-room";

import {
  db,
  classMarketScenarios,
  marketEventDecisions,
  marketPortfolioReviews,
  dbWithTransaction,
  classes,
  clients,
  managers,
  classStockPrices,
  news,
  guests,
  wallets,
  transactions,
  holdings,
} from "@repo/db";
import { eq, and, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withAuth } from "@/lib/safe-action";
import { randomUUID } from "crypto";
import { Class, Manager, Client } from "@/types";
import { parseFinplayProgram } from "@repo/utils/metaverse";

export interface ClassWithRelations extends Class {
  client: Client | null;
  manager: Manager | null;
}

const classSchema = z.object({
  name: z.string().min(1, "수업명은 필수입니다."),
  totalDays: z.coerce
    .number({
      invalid_type_error: "총 게임 일수는 숫자여야 합니다.",
    })
    .min(1, "총 게임 일수는 1 이상이어야 합니다.")
    .default(8),
  managerId: z.string().min(1, "매니저 선택은 필수입니다."),
  clientId: z.string().min(1, "클라이언트 선택은 필수입니다."),
  loginMethod: z.enum(["account", "qr"]).default("account"),
  programType: z
    .enum(["stock_game", "finance_sim", "metaverse"])
    .default("stock_game"),
  // Older clients omit this field. Malformed input must not silently create
  // a session with no instructor settings.
  metaverseProgram: z.string().transform((raw, ctx) => {
    let program;
    try {
      program = parseFinplayProgram(JSON.parse(raw));
    } catch {
      program = null;
    }
    if (program) return program;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "교육 대상, 금융 주제, 수업 공간, 시작 자금과 수업 시간을 확인해 주세요.",
    });
    return z.NEVER;
  }).optional(),
  difficulty: z.enum(["normal", "easy"]).default("normal"),
  currentDay: z.coerce
    .number()
    .min(1, "현재 Day는 1 이상이어야 합니다.")
    .optional(),
}).refine(
  (data) => !data.metaverseProgram || data.programType === "metaverse",
  {
    message: "교육 과정 설정은 핀플레이 수업에만 적용할 수 있습니다.",
    path: ["metaverseProgram"],
  }
);

/**
 * 고유한 6자리 클래스 코드 생성
 */
async function generateUniqueClassCode(): Promise<string> {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code: string;
  let isUnique = false;

  while (!isUnique) {
    // 6자리 랜덤 코드 생성
    code = Array.from({ length: 6 }, () =>
      characters.charAt(Math.floor(Math.random() * characters.length)),
    ).join("");

    // 중복 체크
    const existingClass = await db.query.classes.findFirst({
      where: eq(classes.code, code),
    });

    if (!existingClass) {
      isUnique = true;
    }
  }

  return code!;
}

// CREATE: 새로운 클래스 생성
export const createClass = withAuth(async (user, formData: FormData) => {
  const rawData = Object.fromEntries(formData.entries());
  const eventSettings = z
    .object({
      eventMode: z.enum(["basic", "crisis"]).default("basic"),
      eventDifficulty: z.enum(["easy", "normal", "hard"]).default("normal"),
    })
    .safeParse(rawData);
  if (!eventSettings.success)
    return { error: { _form: ["게임 모드와 난이도를 확인해 주세요."] } };
  const { eventMode, eventDifficulty } = eventSettings.data;
  const selection = z.array(z.string().uuid()).safeParse(formData.getAll("selectedStockIds"));
  if (!selection.success)
    return { error: { _form: ["선택한 종목 정보를 확인해 주세요."] } };
  if (eventMode === "crisis" && rawData.programType !== "stock_game")
    return {
      error: { _form: ["이벤트는 주식 게임에서만 사용할 수 있습니다."] },
    };
  const validation = classSchema.safeParse(
    eventMode === "crisis"
      ? {
          ...rawData,
          totalDays: 10,
          currentDay: 1,
          difficulty: eventDifficulty === "hard" ? "normal" : eventDifficulty,
        }
      : rawData,
  );

  if (!validation.success) {
    return { error: validation.error.flatten().fieldErrors };
  }

  try {
    // 고유한 클래스 코드 생성
    const classCode = await generateUniqueClassCode();

    const newClass = await dbWithTransaction.transaction(async (tx) => {
      const [created] = await tx
        .insert(classes)
        .values({
          name: validation.data.name,
          code: classCode,
          totalDays: validation.data.totalDays,
          managerId: validation.data.managerId,
          clientId: validation.data.clientId,
          loginMethod: validation.data.loginMethod,
          programType: validation.data.programType,
          metaverseProgram: validation.data.metaverseProgram,
          selectedStockIds: eventMode === "basic" && validation.data.programType === "stock_game" && selection.data.length
            ? [...new Set(selection.data)]
            : null,
          difficulty: validation.data.difficulty,
          currentDay: validation.data.currentDay,
          createdBy: user.id,
        })
        .returning({ id: classes.id, code: classes.code });
      if (!created) throw new Error("수업 생성에 실패했습니다.");
      if (eventMode === "crisis")
        await prepareMarketScenario(tx, user.id, {
          classId: created.id,
          difficulty: eventDifficulty,
        });
      return created;
    });

    if (!newClass) {
      throw new Error("클래스 생성 후 ID를 반환받지 못했습니다.");
    }

    const data = await db.query.classes.findFirst({
      where: eq(classes.id, newClass.id),
      with: {
        client: true,
        manager: true,
      },
    });

    revalidatePath("/admin/classes");
    if (validation.data.metaverseProgram) revalidatePath("/protected/metaverse");
    return {
      message: `수업이 생성되었습니다.\n수업 코드: ${classCode}`,
      data: { ...data, code: classCode },
    };
  } catch (e) {
    const error =
      e instanceof Error ? e : new Error("An unknown error occurred");
    return { error: { _form: [error.message] } };
  }
});

// UPDATE: 클래스 정보 수정
export const updateClass = withAuth(
  async (user, classId: string, formData: FormData) => {
    const rawData = Object.fromEntries(formData.entries());
    const validation = classSchema.safeParse(rawData);

    if (!validation.success) {
      return { error: validation.error.flatten().fieldErrors };
    }

    try {
      await dbWithTransaction.transaction(async (tx) => {
        const [course] = await tx
          .select()
          .from(classes)
          .where(and(eq(classes.id, classId), eq(classes.createdBy, user.id)))
          .for("update");
        if (!course) throw new Error("수업 접근 권한이 없습니다.");
        if (validation.data.metaverseProgram &&
            (course.programType !== "metaverse" || course.status !== "setting")) {
          throw new Error("핀플레이 과정은 수업 시작 전에만 변경할 수 있습니다.");
        }
        if (course.programType === "metaverse" && validation.data.programType !== "metaverse") {
          throw new Error("핀플레이 수업의 프로그램 유형은 변경할 수 없습니다.");
        }
        // A form opened before the map picker was released must not reset an existing map.
        const program = validation.data.metaverseProgram;
        if (program && !program.mapTheme && course.metaverseProgram?.mapTheme) {
          program.mapTheme = course.metaverseProgram.mapTheme;
        }
        const event = await tx.query.classMarketScenarios.findFirst({
          where: eq(classMarketScenarios.classId, classId),
        });
        if (
          event &&
          (validation.data.totalDays !== event.scenario.days.length ||
            validation.data.programType !== "stock_game" ||
            validation.data.difficulty !== course.difficulty ||
            (validation.data.currentDay !== undefined &&
              validation.data.currentDay !== course.currentDay))
        )
          throw new Error("이벤트의 일수·난이도·진행일은 수정할 수 없습니다.");
        await tx
          .update(classes)
          .set(validation.data)
          .where(eq(classes.id, classId));
      });

      const data = await db.query.classes.findFirst({
        where: eq(classes.id, classId),
        with: {
          client: true,
          manager: true,
        },
      });

      revalidatePath("/admin/classes");
      if (validation.data.metaverseProgram) revalidatePath("/protected/metaverse");
      return { message: "수업 정보가 수정되었습니다.", data };
    } catch (e) {
      const error =
        e instanceof Error ? e : new Error("An unknown error occurred");
      return { error: { _form: [error.message] } };
    }
  },
);

// DELETE: 클래스 삭제
export const deleteClass = withAuth(async (user, classId: string) => {
  try {
    await dbWithTransaction.transaction(async (tx) => {
      // 1. 해당 클래스의 모든 게스트 조회
      const classGuests = await tx.query.guests.findMany({
        where: eq(guests.classId, classId),
        with: {
          wallet: true,
        },
      });

      // 2. 각 게스트의 관련 데이터 삭제
      for (const guest of classGuests) {
        if (guest.wallet) {
          // 2-1. 거래 내역 삭제 (walletId 참조)
          await tx
            .delete(transactions)
            .where(eq(transactions.walletId, guest.wallet.id));

          // 2-2. 지갑 삭제 (guestId 참조)
          await tx.delete(wallets).where(eq(wallets.guestId, guest.id));
        }

        // 2-3. 보유 주식 삭제 (guestId 참조)
        await tx.delete(holdings).where(eq(holdings.guestId, guest.id));
      }

      // 3. 클래스 관련 데이터 삭제
      await tx
        .delete(classStockPrices)
        .where(eq(classStockPrices.classId, classId));
      await tx.delete(news).where(eq(news.classId, classId));

      // 4. 게스트 삭제
      await tx.delete(guests).where(eq(guests.classId, classId));

      // 5. 클래스 삭제
      await tx.delete(classes).where(eq(classes.id, classId));
    });

    revalidatePath("/admin/classes");
    return { message: "수업 및 관련 정보가 삭제되었습니다.", success: true };
  } catch (e) {
    const error =
      e instanceof Error ? e : new Error("An unknown error occurred");
    console.error("클래스 삭제 실패:", error);
    return { error: { _form: [error.message] }, success: false };
  }
});

// 클라이언트와 매니저 목록 조회
export const getClientsAndManagers = withAuth(async (user) => {
  try {
    const clientsData = await db
      .select({ id: clients.id, name: clients.name })
      .from(clients)
      .where(eq(clients.createdBy, user.id));

    const managersData = await db.query.managers.findMany({
      where: eq(managers.createdBy, user.id),
    });

    const formattedManagers = managersData.map((m) => ({
      id: m.id,
      name: m.name,
      clientId: m.clientId,
    }));

    return {
      clients: clientsData,
      managers: formattedManagers,
    };
  } catch (e) {
    const error =
      e instanceof Error ? e : new Error("An unknown error occurred");
    console.error("데이터를 불러오는 중 오류가 발생했습니다:", error);
    throw new Error(
      `데이터를 불러오는 중 오류가 발생했습니다: ${error.message}`,
    );
  }
});

// READ: 모든 클래스 조회
export const getClasses = withAuth(async (user) => {
  try {
    const classesData = await db.query.classes.findMany({
      where: eq(classes.createdBy, user.id),
      with: {
        client: true,
        manager: true,
      },
      orderBy: (classes, { desc }) => [desc(classes.createdAt)],
    });

    if (classesData.length === 0) {
      return {
        data: [],
        error: null,
        success: true,
      };
    }

    // 모든 클래스의 totalDays 일괄 조회 (N+1 쿼리 해결)
    const classIds = classesData.map((c) => c.id);

    // SQL로 각 클래스의 최대 Day 한 번에 조회
    const events = await db.select({ id: classMarketScenarios.classId }).from(classMarketScenarios)
      .where(inArray(classMarketScenarios.classId, classIds));
    const eventIds = new Set(events.map(row => row.id));
    const maxDaysResult = await db
      .select({
        classId: classStockPrices.classId,
        maxDay: sql<number>`MAX(${classStockPrices.day})`,
      })
      .from(classStockPrices)
      .where(inArray(classStockPrices.classId, classIds))
      .groupBy(classStockPrices.classId);

    // 맵으로 변환
    const maxDayMap = new Map(
      maxDaysResult.map((r) => [r.classId, r.maxDay || 0]),
    );

    // 클래스 데이터에 totalDays 추가 (메모리에서 매칭)
    const classesWithTotalDays = classesData.map((classItem) => ({
      ...classItem,
      isMarketEvent: eventIds.has(classItem.id),
      totalDays: maxDayMap.get(classItem.id) || 0,
    }));

    return {
      data: classesWithTotalDays,
      error: null,
      success: true,
    };
  } catch (e) {
    const error =
      e instanceof Error ? e : new Error("An unknown error occurred");
    console.error("클래스 목록을 불러오는 중 오류가 발생했습니다:", error);
    return {
      data: null,
      error,
      success: false,
    };
  }
});

// READ: 특정 클래스 조회
export const getClassById = withAuth(async (user, classId: string) => {
  try {
    const classData = await db.query.classes.findFirst({
      where: eq(classes.id, classId),
      with: {
        client: true,
        manager: true,
      },
    });

    if (!classData || classData.createdBy !== user.id) {
      return {
        data: null,
        error: null,
        success: false,
      };
    }

    return {
      data: classData,
      error: null,
      success: true,
    };
  } catch (e) {
    const error =
      e instanceof Error ? e : new Error("An unknown error occurred");
    console.error("클래스 정보를 불러오는 중 오류가 발생했습니다:", error);
    return {
      data: null,
      error,
      success: false,
    };
  }
});

// 클래스의 current_day 업데이트
export const updateClassCurrentDay = withAuth(
  async (user, classId: string, currentDay: number) => {
    try {
      await dbWithTransaction.transaction(async (tx) => {
        const [course] = await tx
          .select()
          .from(classes)
          .where(and(eq(classes.id, classId), eq(classes.createdBy, user.id)))
          .for("update");
        if (!course) throw new Error("수업 접근 권한이 없습니다.");
        const event = await tx.query.classMarketScenarios.findFirst({
          where: eq(classMarketScenarios.classId, classId),
        });
        if (event)
          throw new Error("이벤트 수업은 Day +1로만 진행할 수 있습니다.");
        if (!Number.isInteger(currentDay) || currentDay < 1 || currentDay > course.totalDays)
          throw new Error("수업 기간 안에서 Day를 선택해 주세요.");
        await tx
          .update(classes)
          .set({ currentDay })
          .where(eq(classes.id, classId));
      });
      revalidatePath("/game-management");
      return { message: `현재 Day가 ${currentDay}로 업데이트되었습니다.` };
    } catch (e) {
      const error =
        e instanceof Error ? e : new Error("An unknown error occurred");
      throw new Error(`현재 Day 업데이트 실패: ${error.message}`);
    }
  },
);

// 클래스 상태 변경 (설정 -> 진행, 진행 -> 종료)
export const updateClassStatus = withAuth(
  async (user, classId: string, newStatus: "active" | "ended") => {
    try {
      const completion = dbWithTransaction.transaction(async (tx) => {
        const [currentClass] = await tx.select().from(classes)
          .where(and(eq(classes.id, classId), eq(classes.createdBy, user.id))).for("update");
        if (!currentClass) return { success: false, error: "수업 접근 권한이 없습니다." };
        const finishRoom = newStatus === "ended" && currentClass.programType === "metaverse";
        // A refreshed or second tab can retry after commit but before the
        // first response arrives. Re-send the notification only.
        if (finishRoom && currentClass.status === "ended") {
          return { success: true, finishRoom, alreadyEnded: true };
        }
        if (!(currentClass.status === "setting" && newStatus === "active") &&
            !(currentClass.status === "active" && newStatus === "ended")) {
          return { success: false, error: "현재 수업 상태에서는 변경할 수 없습니다." };
        }
        if (newStatus === "active" && currentClass.selectedStockIds?.length) {
          const selected = currentClass.selectedStockIds;
          const counts = await tx.select({
            day: classStockPrices.day,
            count: sql<number>`count(distinct ${classStockPrices.stockId})`.mapWith(Number),
          }).from(classStockPrices).where(and(
            eq(classStockPrices.classId, classId),
            inArray(classStockPrices.stockId, selected),
          )).groupBy(classStockPrices.day);
          const byDay = new Map(counts.map((row) => [row.day, row.count]));
          for (let day = 1; day <= currentClass.totalDays; day++) {
            const missing = selected.length - (byDay.get(day) ?? 0);
            if (missing > 0) return { success: false, error: `Day ${day}: 선택한 ${selected.length}개 중 ${missing}개 종목의 가격을 준비한 뒤 시작해 주세요.` };
          }
        }
        if (newStatus === "ended") {
          const event = await tx.query.classMarketScenarios.findFirst({ where: eq(classMarketScenarios.classId, classId) });
          if (event && currentClass.currentDay < event.scenario.days.length) {
            return { success: false, error: "금융위기 수업은 Day " + event.scenario.days.length + " 회고 후 종료할 수 있습니다." };
          }
        }
        if (finishRoom) await finishFinplay(tx, classId);
        await tx.update(classes).set({ status: newStatus }).where(eq(classes.id, classId));
        return { success: true, finishRoom, alreadyEnded: false };
      }).then(async (committed) => {
        if (committed.finishRoom) await notifyFinplayEnded(classId);
        return committed;
      });
      if (newStatus === "ended") keepClosureAlive(completion);
      const result = await completion;
      if (!result.success) return { success: false as const, error: result.error };
      revalidatePath("/protected/classes");
      if (result.finishRoom) revalidatePath(`/protected/metaverse/${classId}`);
      if (result.alreadyEnded) {
        return {
          success: true as const, alreadyEnded: true as const,
          message: "이미 종료된 수업입니다. 결과 리포트를 확인해 주세요.",
        };
      }

      const statusText = newStatus === "active" ? "진행 중" : "종료";
      return {
        success: true as const,
        message: `클래스 상태가 '${statusText}'로 변경되었습니다.`,
      };
    } catch (e) {
      const error =
        e instanceof Error ? e : new Error("An unknown error occurred");
      console.error("클래스 상태 변경 실패:", error);
      return {
        success: false,
        error: error.message,
      };
    }
  },
);

// Day 증가 + 모든 게스트에게 지원금 지급
export const incrementDayAndPayAllowance = withAuth(
  async (
    user,
    classId: string,
    expectedCurrentDay: number,
    allowUnwritten = false,
  ) => {
    try {
      return await dbWithTransaction.transaction(async (tx) => {
        // 1. 클래스 정보 조회
        const [classInfo] = await tx
          .select()
          .from(classes)
          .where(and(eq(classes.id, classId), eq(classes.createdBy, user.id)))
          .for("update");
        const event = await tx.query.classMarketScenarios.findFirst({
          where: eq(classMarketScenarios.classId, classId),
        });
        if (!classInfo) throw new Error("클래스를 찾을 수 없습니다.");
        if (classInfo.status !== "active")
          throw new Error("진행 중인 수업에서만 Day를 변경할 수 있습니다.");
        // 잠금을 얻은 뒤 요청 시점의 Day와 비교해 재시도와 동시 진행을 차단한다.
        if (expectedCurrentDay !== classInfo.currentDay)
          throw new Error("수업 Day가 이미 변경되었습니다. 새로고침해 주세요.");
        const lastDay = event?.scenario.days.length ?? classInfo.totalDays;
        if (classInfo.currentDay >= lastDay)
          throw new Error("마지막 Day에는 더 이상 진행할 수 없습니다.");
        if (!event) {
          const nextPrice = await tx.query.classStockPrices.findFirst({
            where: and(
              eq(classStockPrices.classId, classId),
              eq(classStockPrices.day, classInfo.currentDay + 1),
            ),
            columns: { id: true },
          });
          if (!nextPrice) throw new Error("다음 Day의 주가가 준비되지 않았습니다.");
        }
        if (event) {
          const participants = await tx.query.guests.findMany({
            where: eq(guests.classId, classId),
          });
          const recorded = await tx
            .select({ guestId: marketEventDecisions.guestId })
            .from(marketEventDecisions)
            .where(
              and(
                eq(marketEventDecisions.classId, classId),
                eq(marketEventDecisions.day, classInfo.currentDay),
              ),
            );
          const done = new Set(recorded.map((r) => r.guestId));
          const missing = participants.filter((g) => !done.has(g.id)).length;
          if (missing > 0 && !allowUnwritten)
            return {
              success: false,
              needsConfirmation: true,
              missingCount: missing,
              message:
                "아직 " +
                missing +
                "명이 이유를 남기지 않았습니다. 그대로 다음 Day로 진행할까요?",
            };
          const classWallets = participants.length
            ? await tx.query.wallets.findMany({
                where: inArray(
                  wallets.guestId,
                  participants.map((g) => g.id),
                ),
              })
            : [];
          const positions = await tx.query.holdings.findMany({
            where: eq(holdings.classId, classId),
          });
          const today = event.scenario.days[classInfo.currentDay - 1]!;
          const tomorrow = event.scenario.days[classInfo.currentDay]!;
          const round = (v: number) => Math.round(v * 100) / 100;
          const reviews = classWallets.map((wallet) => {
            const cash = Number(wallet.balance);
            const assets = positions
              .filter((p) => p.guestId === wallet.guestId && p.quantity > 0)
              .map((p) => {
                const now = today.prices.find((x) => x.stockId === p.stockId),
                  next = tomorrow.prices.find((x) => x.stockId === p.stockId);
                if (!now || !next)
                  throw new Error(
                    "보유 종목의 이벤트 가격을 확인할 수 없습니다.",
                  );
                return {
                  name: event.scenario.stocks.find(
                    (s) => s.stockId === p.stockId,
                  )!.name,
                  value: round(now.price * p.quantity),
                  nextValue: round(next.price * p.quantity),
                };
              });
            const before = round(
              cash + assets.reduce((v, a) => v + a.value, 0),
            );
            const after = round(
              cash + assets.reduce((v, a) => v + a.nextValue, 0),
            );
            const allocation = [
              { name: "현금", value: cash },
              ...assets.map(({ name, value }) => ({ name, value })),
            ].map((a) => ({
              ...a,
              percent: before > 0 ? round((a.value / before) * 100) : 0,
            }));
            return {
              classId,
              guestId: wallet.guestId,
              day: classInfo.currentDay,
              snapshot: {
                day: classInfo.currentDay,
                cash,
                before,
                after,
                marketChange: round(after - before),
                allowance: 100000,
                allocation,
              },
            };
          });
          if (reviews.length)
            await tx.insert(marketPortfolioReviews).values(reviews);
        }
        const newDay = (classInfo.currentDay || 0) + 1;

        // 2. 클래스의 currentDay +1
        await tx
          .update(classes)
          .set({ currentDay: newDay })
          .where(eq(classes.id, classId));

        // 3. 해당 클래스의 모든 게스트 ID 조회
        const classGuests = await tx.query.guests.findMany({
          where: eq(guests.classId, classId),
          columns: {
            id: true,
          },
        });

        if (classGuests.length === 0) {
          return {
            success: true,
            message: `Day ${newDay}로 증가했습니다. (학생 없음)`,
            newDay,
            paidCount: 0,
          };
        }

        const guestIds = classGuests.map((g) => g.id);

        // 4. 모든 지갑 일괄 조회 (N+1 쿼리 해결)
        const allWallets = await tx.query.wallets.findMany({
          where: inArray(wallets.guestId, guestIds),
        });

        if (allWallets.length === 0) {
          console.warn("지갑을 찾을 수 없습니다.");
          return {
            success: true,
            message: `Day ${newDay}로 증가했습니다. (지갑 없음)`,
            newDay,
            paidCount: 0,
          };
        }

        // Day를 되돌려도 지급 기록은 남는다. 그 사이 합류한 학생만 새로 지급한다.
        const payments = await tx.query.transactions.findMany({
          where: and(
            eq(transactions.classId, classId),
            eq(transactions.day, newDay),
            eq(transactions.type, "deposit"),
            eq(transactions.subType, "benefit"),
          ),
          columns: { walletId: true },
        });
        const paid = new Set(payments.map((payment) => payment.walletId));
        const unpaid = allWallets.filter((wallet) => !paid.has(wallet.id));
        if (!unpaid.length) {
          return {
            success: true,
            message: `Day ${newDay}로 이동했습니다. 이미 지급한 용돈은 다시 지급하지 않았습니다.`,
            newDay,
            paidCount: 0,
          };
        }

        // 잔액과 거래내역에 동일한 지급 대상을 사용한다.
        const allowanceAmount = 100000;
        await tx
          .update(wallets)
          .set({
            balance: sql`ROUND(CAST(COALESCE(${wallets.balance}, '0') AS NUMERIC) + ${allowanceAmount}, 2)`,
          })
          .where(inArray(wallets.id, unpaid.map((wallet) => wallet.id)));

        // 6. 거래내역 일괄 삽입
        const transactionValues = unpaid.map((wallet) => ({
          walletId: wallet.id,
          stockId: null,
          type: "deposit",
          subType: "benefit",
          quantity: 0,
          price: allowanceAmount.toString(),
          day: newDay,
          classId: classId,
        })) satisfies Array<typeof transactions.$inferInsert>;

        await tx.insert(transactions).values(transactionValues);

        const paidCount = unpaid.length;

        return {
          success: true,
          message: `Day ${newDay}로 증가하고 ${paidCount}명에게 10만원을 지급했습니다.`,
          newDay,
          paidCount,
        };
      });
    } catch (e) {
      const error =
        e instanceof Error ? e : new Error("An unknown error occurred");
      console.error("Day 증가 및 지원금 지급 실패:", error);
      return {
        success: false,
        error: error.message,
      };
    } finally {
      revalidatePath("/game-management");
    }
  },
);

// QR 코드 토큰 생성
export const generateQRToken = withAuth(async (user, classId: string) => {
  try {
    // 클래스 조회
    const classData = await db.query.classes.findFirst({
      where: eq(classes.id, classId),
    });

    if (!classData) {
      return { error: "클래스를 찾을 수 없습니다." };
    }

    // QR 로그인 방식이 아닌 경우
    if (classData.loginMethod !== "qr") {
      return { error: "이 클래스는 QR 로그인 방식이 아닙니다." };
    }

    // 새로운 토큰 생성 (UUID)
    const qrToken = randomUUID();

    // 만료 시간 설정 (12시간)
    const qrExpiresAt = new Date();
    qrExpiresAt.setHours(qrExpiresAt.getHours() + 12);

    // DB 업데이트
    await db
      .update(classes)
      .set({
        qrToken,
        qrExpiresAt,
      })
      .where(eq(classes.id, classId));

    revalidatePath(`/admin/classes/${classId}`);

    return {
      success: true,
      qrToken,
      qrExpiresAt: qrExpiresAt.toISOString(),
    };
  } catch (e) {
    const error =
      e instanceof Error ? e : new Error("An unknown error occurred");
    return { error: error.message };
  }
});
