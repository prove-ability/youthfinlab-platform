import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defaultProgram } from "@repo/utils/metaverse";
import * as schema from "../packages/db/src/schema";
import { db, engine } from "./database";
import { admin } from "./identity";
import {
  getMetaverseClassSummary,
  getMetaverseLiveSummary,
} from "../apps/admin/src/actions/metaverseActions";

const { generateDrizzleJson, generateMigration } = createRequire(
  import.meta.url,
)("drizzle-kit/api");
const clientId = randomUUID();
const managerId = randomUUID();

beforeAll(async () => {
  const ddl = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  );
  for (const statement of ddl) await engine.exec(statement);
  await db.insert(schema.clients).values({
    id: clientId,
    name: "교육기관",
    createdBy: admin.id,
  });
  await db.insert(schema.managers).values({
    id: managerId,
    name: "담당자",
    clientId,
    createdBy: admin.id,
  });
});

afterAll(() => engine.close());

async function createClass(createdBy = admin.id) {
  const id = randomUUID();
  await db.insert(schema.classes).values({
    id,
    createdBy,
    clientId,
    managerId,
    code: id.slice(0, 6),
    name: "실시간 수업",
    totalDays: 1,
    status: "active",
    programType: "metaverse",
  });
  return id;
}

describe("핀플레이 실시간 현황판", () => {
  it("denies another instructor's class and returns zeros for an empty class", async () => {
    const other = await createClass(randomUUID());
    await expect(getMetaverseLiveSummary(other)).rejects.toThrow("접근 권한");
    const id = await createClass();
    const query = vi.spyOn(engine, "query");
    try {
      expect(await getMetaverseLiveSummary(id)).toMatchObject({
        participantCount: 0,
        avgTotalAssets: 0,
        avgSavingsRate: 0,
        avgQuizAccuracy: 0,
        personaDistribution: [],
        students: [],
      });
      expect(query).toHaveBeenCalledTimes(2);
    } finally {
      query.mockRestore();
    }
  });

  it("matches the full report without CSV, contact details or per-student queries", async () => {
    const classId = await createClass();
    const guests = Array.from({ length: 31 }, (_, i) => ({
      id: randomUUID(),
      classId,
      name: `학생${i}`,
      nickname: `참여자${i}`,
      loginId: `guest${i}`,
      password: "fixture",
      mobilePhone: "",
      affiliation: "",
      grade: "",
    }));
    await db.insert(schema.guests).values(guests);
    // One registered guest has not entered the game yet.
    const profiles = guests.slice(0, 30).map(({ id }, i) => ({
      id: randomUUID(),
      guestId: id,
      classId,
      cash: 3000,
      savings: 2000,
      updatedAt: new Date(1_700_000_000_000 - i * 1000),
    }));
    await db.insert(schema.metaverseProfiles).values(profiles);
    const profileId = profiles[0]!.id;
    await db.insert(schema.metaverseItems).values([
      { profileId, itemId: "tool-bicycle", quantity: 1 },
      { profileId, itemId: "tool-newspaper", quantity: 2 },
    ]);
    // At 25% asset spending, the bicycle determines the asset-builder persona.
    await db.insert(schema.metaverseLedgerEntries).values([
      {
        profileId,
        entryType: "buy_asset",
        amount: -1000,
        balanceAfter: 6000,
        description: "자산",
      },
      {
        profileId,
        entryType: "buy_want",
        amount: -3000,
        balanceAfter: 3000,
        description: "소비",
      },
    ]);
    const quizId = randomUUID();
    await db.insert(schema.metaverseQuizzes).values({
      id: quizId,
      gradeTrack: "elementary",
      quizType: "ox",
      prompt: "테스트",
      acceptedAnswersJson: ["O"],
      explanation: "설명",
    });
    await db.insert(schema.metaverseQuizAttempts).values([
      { profileId, quizId, isCorrect: true, submittedAnswer: "O" },
      { profileId, quizId, isCorrect: false, submittedAnswer: "X" },
    ]);

    const full = await getMetaverseClassSummary(classId);
    if ("success" in full) throw new Error("Missing detailed report");
    expect(full.studentCount).toBe(31);
    expect(full.csvContent).toContain("참여자0");
    expect(full.detailedCsvContent).toContain("참여자0");
    expect(full.students[0]).toMatchObject({
      profileId,
      ownedItemCount: 3,
      report: { personaCode: "asset_builder" },
    });

    const query = vi.spyOn(engine, "query");
    try {
      const live = await getMetaverseLiveSummary(classId);
      if ("success" in live) throw new Error("Missing live report");
      expect(query).toHaveBeenCalledTimes(4);
      expect(live).not.toHaveProperty("csvContent");
      expect(live).not.toHaveProperty("detailedCsvContent");
      expect(live).not.toHaveProperty("studentCount");
      expect(live.classData).toEqual({
        id: classId,
        code: full.classData.code,
        name: full.classData.name,
        metaverseProgram: null,
      });
      expect(live).toMatchObject({
        participantCount: 30,
        avgTotalAssets: 5000,
        avgSavingsRate: 40,
        avgQuizAccuracy: 2,
        personaDistribution: full.personaDistribution,
      });
      expect(live.students).toEqual(
        full.students.map((s) => ({
          profileId: s.profileId,
          nickname: s.nickname,
          programLabel: s.programLabel,
          virtualDay: s.virtualDay,
          report: {
            totalAssets: s.report.totalAssets,
            savingsRate: s.report.savingsRate,
            personaTitle: s.report.personaTitle,
            personaBadge: s.report.personaBadge,
            totalQuizAttempts: s.report.totalQuizAttempts,
            correctQuizCount: s.report.correctQuizCount,
          },
        })),
      );
      const bytes = (value: unknown) =>
        Buffer.byteLength(JSON.stringify(value));
      expect(bytes(live)).toBeLessThan(bytes(full) / 3);

      const program = defaultProgram();
      await db
        .update(schema.classes)
        .set({ metaverseProgram: program })
        .where(eq(schema.classes.id, classId));
      const configured = await getMetaverseLiveSummary(classId);
      if ("success" in configured) throw new Error("Missing configured report");
      expect(configured.classData.metaverseProgram).toEqual(program);
      expect(configured.students[0]?.programLabel).toBeUndefined();
      const detail = await getMetaverseClassSummary(classId);
      if ("success" in detail) throw new Error("Missing detailed report");
      expect(detail.students[0]?.programLabel).toBeTruthy();
    } finally {
      query.mockRestore();
    }
  });
});
