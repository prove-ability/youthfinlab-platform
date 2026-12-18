"use server";

import { db, classes } from "@repo/db";
import { eq } from "drizzle-orm";
import { calculateRankingData, type RankingEntry } from "../lib/class-ranking";
export type { RankingEntry } from "../lib/class-ranking";
import { unstable_cache } from "next/cache";
import { withAuth } from "@/lib/with-auth";
import { checkClassStatus } from "@/lib/class-status";

/**
 * 캐싱된 랭킹 데이터 조회 함수
 * 5분 TTL, classId와 day를 기준으로 캐싱
 * isCurrentUser는 캐시 키와 무관하므로 캐시에 포함하지 않는다.
 */
const getCachedRankingData = (classId: string, currentDay: number) => {
  return unstable_cache(
    async () => calculateRankingData(classId, currentDay),
    [`ranking-${classId}-${currentDay}`],
    {
      revalidate: 300, // 5분 TTL
      tags: [`ranking-${classId}`, `ranking-${classId}-day-${currentDay}`],
    }
  )();
};

/**
 * 클래스 내 게스트들의 수익 랭킹 조회
 * 수익률 기준 정렬, 동일 시 닉네임 가나다 순
 * 
 * 캐싱 전략:
 * - 5분 TTL로 자동 갱신
 * - 거래 발생 시 revalidateTag로 즉시 무효화
 */
export const getClassRanking = withAuth(async (user) => {
  // 클래스 상태 확인
  await checkClassStatus();

  try {
    // 클래스 정보 조회
    const classInfo = await db.query.classes.findFirst({
      where: eq(classes.id, user.classId),
      columns: { currentDay: true },
    });

    if (!classInfo || classInfo.currentDay === null) {
      return { rankings: [], currentDay: 1 };
    }

    const currentDay = classInfo.currentDay;

    // 캐싱된 랭킹 데이터 조회 (isCurrentUser는 캐시 밖에서 주입)
    const cachedData = await getCachedRankingData(user.classId, currentDay);
    const rankedData: RankingEntry[] = cachedData.map((entry) => ({
      ...entry,
      isCurrentUser: entry.guestId === user.id,
    }));

    return {
      rankings: rankedData,
      currentDay,
    };
  } catch (error) {
    console.error("Failed to fetch class ranking:", error);
    return { rankings: [], currentDay: 1 };
  }
});
