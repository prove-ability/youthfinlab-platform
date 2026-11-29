/**
 * @file DB 마이그레이션 CLI 진입점.
 * @remarks 사용처 확인: 2026-11-29. 앱에서 직접 import하지 않음. 루트 db:migrate 명령으로 실행하며 admin·stock-sim·finance-sim의 공용 DB에 영향. homepage 미사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const runMigrate = async () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set in .env file');
  }

  console.log('Starting migration...');
  const sql = postgres(connectionString, { max: 1 });
  const db = drizzle(sql);

  await migrate(db, { migrationsFolder: './packages/db/migrations' });

  console.log('Migration completed successfully!');
  await sql.end();
};

runMigrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
