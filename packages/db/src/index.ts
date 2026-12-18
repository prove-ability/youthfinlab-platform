/**
 * @file 서버 전용 데이터베이스 연결과 스키마 진입점.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: admin, stock-sim, finance-sim. homepage 미사용. 클라이언트 번들에서 이 진입점을 import하지 말 것.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleServerless } from "drizzle-orm/neon-serverless";
import { neon } from "@neondatabase/serverless";
import { Pool } from "@neondatabase/serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL!;

// HTTP 모드: 빠른 단순 쿼리용 (READ 작업에 최적)
const httpClient = neon(connectionString);
/** @remarks 사용 앱: admin, stock-sim, finance-sim (서버). 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
export const db = drizzleHttp(httpClient, { schema });

// WebSocket 모드: 트랜잭션 지원 (복잡한 WRITE 작업용)
function connect(pool: Pool) {
  return drizzleServerless(pool, { schema });
}

type Database = ReturnType<typeof connect>;

// Workers cannot share WebSocket connections between requests.
const isolated: Pick<Database, "transaction"> = {
  async transaction(callback, config) {
    const pool = new Pool({ connectionString });
    try {
      return await connect(pool).transaction(callback, config);
    } finally {
      await pool.end();
    }
  },
};

export const dbWithTransaction =
  process.env.YFL_WORKER_TRIAL === "1"
    ? isolated
    : connect(new Pool({ connectionString }));

export * from "./schema";
