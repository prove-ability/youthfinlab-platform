import { afterEach, expect, it, vi } from "vitest";

const pools = vi.hoisted(() => [] as { end: ReturnType<typeof vi.fn> }[]);
vi.mock("../packages/db/node_modules/@neondatabase/serverless", () => ({
  neon: () => ({}),
  Pool: class {
    end = vi.fn();
    constructor() { pools.push(this); }
  },
}));
vi.mock("../packages/db/node_modules/drizzle-orm/neon-http", () => ({ drizzle: () => ({}) }));
vi.mock("../packages/db/node_modules/drizzle-orm/neon-serverless", () => ({
  drizzle: (pool: unknown) => ({
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(pool),
  }),
}));
afterEach(() => {
  pools.length = 0;
  vi.unstubAllEnvs();
  vi.resetModules();
});
it("closes separate Worker transaction pools on commit and rollback", async () => {
  vi.stubEnv("YFL_WORKER_TRIAL", "1");
  const { dbWithTransaction: db } = await import("../packages/db/src/index");
  expect(pools).toHaveLength(0);
  const results = await Promise.allSettled([
    db.transaction(async () => 42),
    db.transaction(async () => { throw Error("rollback"); }),
  ]);
  expect(results[0]).toEqual({status:"fulfilled", value:42});
  expect(results[1].status).toBe("rejected");
  expect(pools).toHaveLength(2);
  for(const pool of pools) expect(pool.end).toHaveBeenCalledTimes(1);
});
it("keeps the existing shared pool outside the trial", async () => {
  vi.stubEnv("YFL_WORKER_TRIAL", "0");
  const { dbWithTransaction: db } = await import("../packages/db/src/index");
  await db.transaction(async () => 1);
  await db.transaction(async () => 2);
  expect(pools).toHaveLength(1);
  expect(pools[0].end).not.toHaveBeenCalled();
});
