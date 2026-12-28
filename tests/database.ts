import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "../packages/db/src/schema";
export * from "../packages/db/src/schema";
export const engine = new PGlite();
// PGlite에는 Neon HTTP의 batch가 없다. 독립적인 읽기 묶음을 같은 순서로 반환한다.
export const db = Object.assign(drizzle(engine, { schema }), {
  batch: <T extends readonly PromiseLike<unknown>[]>(reads: T) => Promise.all(reads),
});
// Match the transaction-only facade used on Workers.
export const dbWithTransaction = { transaction: db.transaction.bind(db) };
