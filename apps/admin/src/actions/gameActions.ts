"use server";

import { editGameData, lockEditableGame } from "../lib/market-scenario-guard";
import { revalidatePath } from "next/cache";
import {
  db,
  dbWithTransaction,
  classStockPrices,
  news as newsSchema,
  classes,
  stocks,
  classMarketScenarios,
} from "@repo/db";
import { eq, and, desc, count, sql, lte, inArray } from "drizzle-orm";
import { withAuth } from "@/lib/safe-action";
import {
  ClassStockPrice,
  ClassStockPriceInput,
  News,
  Stock,
  ClassWithRelations,
} from "@/types";

export interface GameData {
  classId: string;
  day: number;
  stocks: {
    stockId: string;
    price: number;
  }[];
  news: {
    title: string;
    content: string;
    relatedStockIds?: string[];
  }[];
}

// 클래스별 주식 가격 조회
export async function getClassStockPrices(
  classId?: string,
  day?: number,
): Promise<ClassStockPrice[]> {
  // 현재 사용자 인증 확인
  const { stackServerApp } = await import("@/stack/server");
  const user = await stackServerApp.getUser();

  if (!user) {
    throw new Error("사용자 인증에 실패했습니다.");
  }

  try {
    // 먼저 사용자의 클래스만 조회
    const { classes } = await import("@repo/db");
    const userClasses = await db.query.classes.findMany({
      where: eq(classes.createdBy, user.id),
      columns: { id: true },
    });

    const userClassIds = userClasses.map((c) => c.id);

    const conditions = [];
    if (classId) {
      // 해당 클래스가 사용자의 것인지 확인
      if (!userClassIds.includes(classId)) {
        throw new Error("권한이 없습니다.");
      }
      conditions.push(eq(classStockPrices.classId, classId));
    } else {
      // classId가 없으면 사용자의 모든 클래스에 대한 데이터만 조회
      if (userClassIds.length > 0) {
        conditions.push(sql`${classStockPrices.classId} IN ${userClassIds}`);
      } else {
        return []; // 사용자의 클래스가 없으면 빈 배열 반환
      }
    }

    if (day !== undefined) {
      conditions.push(eq(classStockPrices.day, day));
    }

    const data = await db.query.classStockPrices.findMany({
      where: and(...conditions),
      orderBy: [desc(classStockPrices.day)],
    });

    return data;
  } catch (error) {
    throw new Error(
      `주식 가격 조회 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
    );
  }
}

// 주식 가격 생성
export const createStockPrice = withAuth(
  async (user, priceData: ClassStockPriceInput): Promise<ClassStockPrice> => {
    try {
      const [data] = await editGameData(priceData.classId, user.id, (tx) =>
        tx.insert(classStockPrices).values(priceData).returning(),
      );
      if (!data) {
        throw new Error("주식 가격 생성 후 데이터 반환에 실패했습니다.");
      }
      revalidatePath("/game-management");
      return data;
    } catch (error) {
      throw new Error(
        `주식 가격 생성 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
      );
    }
  },
);

// 주식 가격 수정
export const updateStockPrice = withAuth(
  async (user, priceData: ClassStockPriceInput): Promise<ClassStockPrice> => {
    try {
      const { id, ...updateData } = priceData;
      if (!id) {
        throw new Error("주식 가격 ID가 필요합니다.");
      }
      const original = await db.query.classStockPrices.findFirst({
        where: eq(classStockPrices.id, id),
      });
      if (!original || original.classId !== priceData.classId)
        throw new Error("가격 정보를 확인할 수 없습니다.");
      const [data] = await editGameData(original.classId, user.id, (tx) =>
        tx
          .update(classStockPrices)
          .set({ ...updateData, updatedAt: new Date() })
          .where(eq(classStockPrices.id, id))
          .returning(),
      );
      if (!data) {
        throw new Error("주식 가격 수정 후 데이터 반환에 실패했습니다.");
      }
      revalidatePath("/game-management");
      return data;
    } catch (error) {
      throw new Error(
        `주식 가격 수정 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
      );
    }
  },
);

// 주식 가격 삭제
export const deleteStockPrice = withAuth(
  async (user, priceId: string): Promise<void> => {
    try {
      const original = await db.query.classStockPrices.findFirst({
        where: eq(classStockPrices.id, priceId),
      });
      if (!original) throw new Error("가격 정보를 찾을 수 없습니다.");
      await editGameData(original.classId, user.id, (tx) =>
        tx.delete(classStockPrices).where(eq(classStockPrices.id, priceId)),
      );
      revalidatePath("/game-management");
    } catch (error) {
      throw new Error(
        `주식 가격 삭제 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
      );
    }
  },
);

// 클래스별 게임 데이터 일괄 생성
export const createGameDay = withAuth(
  async (user, gameData: GameData): Promise<void> => {
    const userId = user.id;
    try {
      await dbWithTransaction.transaction(async (tx) => {
        await lockEditableGame(tx, gameData.classId, userId);

        // 1. 뉴스 생성
        const newsToInsert = gameData.news.map((news) => ({
          day: gameData.day,
          title: news.title,
          content: news.content,
          relatedStockIds: news.relatedStockIds || [],
          classId: gameData.classId,
          createdBy: userId,
        }));

        let createdNews: News[] = [];
        if (newsToInsert.length > 0) {
          createdNews = await tx
            .insert(newsSchema)
            .values(newsToInsert)
            .returning();
        }

        // 2. 주식 가격 생성
        const pricesToInsert = gameData.stocks.map((stock) => ({
          classId: gameData.classId,
          stockId: stock.stockId,
          day: gameData.day,
          price: String(stock.price),
          newsId: createdNews[0]?.id,
        }));

        for (const row of pricesToInsert) {
          const updated = await tx
            .update(classStockPrices)
            .set({ price: row.price })
            .where(
              and(
                eq(classStockPrices.classId, row.classId),
                eq(classStockPrices.stockId, row.stockId),
                eq(classStockPrices.day, row.day),
              ),
            )
            .returning({ id: classStockPrices.id });
          if (updated.length > 1)
            throw new Error("같은 일차에 중복된 주가가 있습니다.");
          if (updated.length === 0)
            await tx.insert(classStockPrices).values(row);
        }
      });

      revalidatePath("/game-management");
    } catch (error) {
      throw new Error(
        `게임 데이터 생성 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
      );
    }
  },
);

// 특정 클래스의 게임 진행 상황 조회
export async function getGameProgress(classId: string): Promise<{
  maxDay: number;
  totalNews: number;
  totalPrices: number;
}> {
  // 현재 사용자 인증 확인
  const { stackServerApp } = await import("@/stack/server");
  const user = await stackServerApp.getUser();

  if (!user) {
    throw new Error("사용자 인증에 실패했습니다.");
  }

  try {
    // 먼저 해당 클래스가 사용자의 것인지 확인
    const { classes } = await import("@repo/db");
    const classData = await db.query.classes.findFirst({
      where: and(eq(classes.id, classId), eq(classes.createdBy, user.id)),
      columns: { id: true },
    });

    if (!classData) {
      throw new Error("권한이 없거나 존재하지 않는 클래스입니다.");
    }

    const maxDayResult = await db
      .select({ value: sql`max(${classStockPrices.day})`.mapWith(Number) })
      .from(classStockPrices)
      .where(eq(classStockPrices.classId, classId));

    const maxDay = maxDayResult[0]?.value || 0;

    const newsCountResult = await db
      .select({ value: count() })
      .from(newsSchema)
      .where(and(eq(newsSchema.classId, classId), lte(newsSchema.day, maxDay)));

    const priceCountResult = await db
      .select({ value: count() })
      .from(classStockPrices)
      .where(eq(classStockPrices.classId, classId));

    return {
      maxDay,
      totalNews: newsCountResult[0]?.value || 0,
      totalPrices: priceCountResult[0]?.value || 0,
    };
  } catch (error) {
    throw new Error(
      `게임 진행 상황 조회 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
    );
  }
}

/**
 * 게임 관리 페이지 전체 데이터 일괄 조회
 * - 클래스 목록
 * - 종목 목록
 * - 선택된 클래스의 게임 진행 상황
 * - 선택된 클래스/Day의 가격 데이터
 */
export async function getGameManagementData(params?: {
  selectedClassId?: string;
  selectedDay?: number;
}): Promise<{
  classes: ClassWithRelations[];
  stocks: Stock[];
  gameProgress: {
    maxDay: number;
    totalNews: number;
    totalPrices: number;
  } | null;
  prices: ClassStockPrice[];
  eventMode: boolean;
}> {
  const { stackServerApp } = await import("@/stack/server");
  const user = await stackServerApp.getUser();

  if (!user) {
    throw new Error("사용자 인증에 실패했습니다.");
  }

  try {
    const userId = user.id;
    const { selectedClassId, selectedDay } = params || {};

    // 1. 사용자의 주식 게임 클래스 목록 조회 (finance_sim 제외)
    const userClasses = await db.query.classes.findMany({
      where: and(
        eq(classes.createdBy, userId),
        eq(classes.programType, "stock_game"),
      ),
      with: {
        client: {
          columns: { id: true, name: true },
        },
        manager: {
          columns: { id: true, name: true },
        },
      },
      orderBy: [desc(classes.createdAt)],
    });

    const userClassIds = userClasses.map((c) => c.id);

    // 2. 종목 목록 조회 (사용자가 생성한 것만)
    const allStocks = await db.query.stocks.findMany({
      where: eq(stocks.createdBy, userId),
      orderBy: [desc(stocks.createdAt)],
    });

    // 3. 선택된 클래스의 게임 진행 상황 (병렬 조회)
    let gameProgress: {
      maxDay: number;
      totalNews: number;
      totalPrices: number;
    } | null = null;

    if (selectedClassId && userClassIds.includes(selectedClassId)) {
      const [maxDayResult, newsCountResult, priceCountResult] =
        await Promise.all([
          db
            .select({
              value: sql`max(${classStockPrices.day})`.mapWith(Number),
            })
            .from(classStockPrices)
            .where(eq(classStockPrices.classId, selectedClassId)),
          db
            .select({ value: count() })
            .from(newsSchema)
            .where(eq(newsSchema.classId, selectedClassId)),
          db
            .select({ value: count() })
            .from(classStockPrices)
            .where(eq(classStockPrices.classId, selectedClassId)),
        ]);

      gameProgress = {
        maxDay: maxDayResult[0]?.value || 0,
        totalNews: newsCountResult[0]?.value || 0,
        totalPrices: priceCountResult[0]?.value || 0,
      };
    }

    // 4. 선택된 클래스/Day의 가격 데이터
    let pricesData: ClassStockPrice[] = [];

    if (selectedClassId && userClassIds.includes(selectedClassId)) {
      const conditions = [eq(classStockPrices.classId, selectedClassId)];
      if (selectedDay !== undefined) {
        conditions.push(eq(classStockPrices.day, selectedDay));
      }

      pricesData = await db.query.classStockPrices.findMany({
        where: and(...conditions),
        orderBy: [desc(classStockPrices.day)],
      });
    }

    const selected = userClasses.find((course) => course.id === selectedClassId);
    const event = selected && await db.query.classMarketScenarios.findFirst({
      where: eq(classMarketScenarios.classId, selected.id),
      columns: { scenario: true },
    });
    // Event stocks are fixed by the scenario. Basic classes without a selection
    // still need the full catalog to add their first price.
    const ids = event
      ? event.scenario.stocks.map((item) => item.stockId)
      : selected?.selectedStockIds?.length ? selected.selectedStockIds : null;
    return {
      classes: userClasses,
      stocks: ids ? allStocks.filter((stock) => ids.includes(stock.id)) : allStocks,
      gameProgress,
      prices: pricesData,
      eventMode: Boolean(event),
    };
  } catch (error) {
    throw new Error(
      `게임 관리 데이터 조회 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`,
    );
  }
}
