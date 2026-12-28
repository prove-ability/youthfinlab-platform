import { createRequire } from "node:module";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { loginWithAccount } from "../apps/metaverse/actions/auth";
import { verifyCredentials } from "../apps/metaverse/lib/auth";
import * as schema from "../packages/db/src/schema";
import { db, engine } from "./database";
import { admin, deleteSession, getSession } from "./identity";

const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)("drizzle-kit/api");
const credentials = { loginId: "guest", password: "local-test", classCode: " abc ", gradeTrack: "middle" } as const;
let classId: string;
let guestId: string;

beforeAll(async () => {
  const ddl = await generateMigration(generateDrizzleJson({}), generateDrizzleJson(schema));
  for (const sql of ddl) await engine.exec(sql);

  const owner = { createdBy: admin.id, name: "핀플레이" };
  const [client] = await db.insert(schema.clients).values(owner).returning();
  const [manager] = await db.insert(schema.managers).values({ ...owner, clientId: client.id }).returning();
  const course = {
    ...owner, clientId: client.id, managerId: manager.id, totalDays: 1,
    programType: "metaverse", status: "active", loginMethod: "account",
  } as const;
  const [active, other] = await db.insert(schema.classes).values([
    { ...course, code: "ABC" },
    { ...course, code: "OTHER" },
    { ...course, code: "CLOSED", status: "ended" },
    { ...course, code: "QR", loginMethod: "qr" },
    { ...course, code: "STOCK", programType: "stock_game" },
  ]).returning();
  classId = active.id;
  const account = {
    classId, name: "참여자", nickname: "Alex", mobilePhone: "", affiliation: "", grade: "",
    loginId: credentials.loginId, password: credentials.password,
  };
  const [guest, moved] = await db.insert(schema.guests).values([
    account, { ...account, loginId: "moved" },
  ]).returning();
  guestId = guest.id;
  await db.insert(schema.metaverseProfiles).values({ guestId: moved.id, classId: other.id });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await deleteSession();
});
afterAll(async () => { await engine.close(); });

it("preserves rejection reasons and scopes credentials to an active account class", async () => {
  for (const [code, password, reason] of [
    ["MISSING", credentials.password, "invalid_class_code"],
    ["QR", credentials.password, "invalid_class_code"],
    ["STOCK", credentials.password, "invalid_class_code"],
    ["CLOSED", credentials.password, "class_not_active"],
    ["OTHER", credentials.password, "invalid_credentials"],
    ["ABC", "wrong", "invalid_credentials"],
  ] as const) {
    expect(await verifyCredentials(credentials.loginId, password, code)).toEqual({ success: false, reason });
  }
});

it("rejects a profile left behind in a different class", async () => {
  expect((await loginWithAccount({ ...credentials, loginId: "moved" })).success).toBe(false);
  expect(await getSession()).toBeFalsy();
});

it("rechecks the class on first entry and reads a returning account in one query", async () => {
  const session = { classId, id: guestId, name: "Alex", loginId: credentials.loginId };
  const invalidAvatar = { ...credentials, avatarColor: "invalid" };
  expect((await loginWithAccount(invalidAvatar)).success).toBe(false);
  expect(await getSession()).toBeFalsy();

  const query = vi.spyOn(engine, "query");
  const statements = () => query.mock.calls.map(([sql]) => sql.trim().split(" ")[0]?.toLowerCase());
  expect(await loginWithAccount(credentials)).toEqual({ success: true });
  expect(statements()).toEqual(["select", "select", "insert"]);
  expect(await getSession()).toEqual(session);
  await deleteSession();

  query.mockClear();
  expect(await loginWithAccount(invalidAvatar)).toEqual({ success: true });
  expect(statements()).toEqual(["select"]);
  expect(await getSession()).toEqual(session);
});
