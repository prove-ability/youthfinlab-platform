import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@repo/db";

export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * 프로덕션 스모크 모니터 및 Uptime 점검용 DB 연결 헬스체크 엔드포인트.
 */
export async function GET() {
  const startedAt = Date.now();
  try {
    await db.execute(sql`SELECT 1`);
    const latencyMs = Date.now() - startedAt;
    return NextResponse.json(
      {
        ok: true,
        service: "yfl-metaverse",
        db: "ok",
        latencyMs,
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        service: "yfl-metaverse",
        db: "error",
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
