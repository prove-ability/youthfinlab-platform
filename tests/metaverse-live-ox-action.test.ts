import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultProgram, type LiveOxRequest, type TeacherOxResponse } from "@repo/utils/metaverse";
import { PROGRAM_QUIZZES } from "@repo/utils/finplay-quizzes";
import * as schema from "../packages/db/src/schema";
import { db, engine } from "./database";
import { admin, stackServerApp } from "./identity";
import { controlLiveOx } from "../apps/admin/src/actions/metaverseActions";
import { getCloudflareContext } from "../apps/admin/cloudflare-context";

vi.mock("../apps/admin/cloudflare-context", () => ({ getCloudflareContext: vi.fn() }));
const request = vi.fn<(id: string, payload: LiveOxRequest) => Promise<TeacherOxResponse>>();
const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)("drizzle-kit/api");
const clientId = randomUUID(), managerId = randomUUID();
const version = randomUUID();
const active: TeacherOxResponse = {
  success: true,
  state: {
    phase: "playing", version, number: 1, quizId: randomUUID(), prompt: "공통 문제",
    startsAt: 100, endsAt: 20100, serverNow: 300,
    connected: 100, participants: 100, answered: 67, result: null,
  },
};

beforeAll(async () => {
  const ddl = await generateMigration(generateDrizzleJson({}), generateDrizzleJson(schema));
  for (const statement of ddl) await engine.exec(statement);
  await db.insert(schema.clients).values({ id: clientId, name: "기관", createdBy: admin.id });
  await db.insert(schema.managers).values({ id: managerId, clientId, name: "강사", createdBy: admin.id });
});
afterAll(() => engine.close());
beforeEach(() => {
  request.mockReset().mockResolvedValue(active);
  vi.mocked(getCloudflareContext).mockReturnValue({
    env: { FINPLAY_ROOMS: {
      idFromName: (id: string) => id,
      get: (id: string) => ({
        async fetch(req: Request) {
          if (req.method !== "POST" || req.url !== "https://room/teacher-ox") {
            return new Response(null, { status: 404 });
          }
          return Response.json(await request(id, await req.json()));
        },
      }),
    } },
  });
});

async function course(options: Partial<typeof schema.classes.$inferInsert> = {}) {
  const id = randomUUID();
  await db.insert(schema.classes).values({
    id, clientId, managerId, code: id.slice(0, 6), createdBy: admin.id,
    name: "핀플레이 OX", totalDays: 1, status: "active", programType: "metaverse",
    metaverseProgram: { ...defaultProgram("adult"), topics: ["invest"], mapTheme: "yeouido" },
    ...options,
  });
  return id;
}

describe("강사 진행 OX 서버 액션", () => {
  it("rejects unauthorized, inactive, non-Finplay and malformed commands before calling the room", async () => {
    const id = await course();
    const auth = vi.spyOn(stackServerApp, "getUser").mockResolvedValueOnce(null as never);
    try {
      await expect(controlLiveOx(id, "status")).resolves.toMatchObject({ success: false });
    } finally {
      auth.mockRestore();
    }
    for (const classId of [
      "bad-id", await course({ createdBy: randomUUID() }), await course({ status: "ended" }),
      await course({ status: "setting" }), await course({ programType: "stock_game" }),
      await course({ code: "OPEN" }),
    ]) {
      await expect(controlLiveOx(classId, "start", version)).resolves.toMatchObject({ success: false });
    }
    await expect(controlLiveOx(id, "start")).resolves.toMatchObject({ success: false });
    await expect(controlLiveOx(id, "prepare", "invalid")).resolves.toMatchObject({ success: false });
    await expect(controlLiveOx(id, "submit" as never, version)).resolves.toMatchObject({ success: false });
    expect(request).not.toHaveBeenCalled();
  });

  it("queries only the course for status, prepare and end and passes room conflicts through", async () => {
    const id = await course();
    const query = vi.spyOn(engine, "query");
    try {
      await controlLiveOx(id, "status");
      await controlLiveOx(id, "prepare", "idle");
      const conflict = { success: false, message: "이미 시작된 문제입니다." } as const;
      request.mockResolvedValueOnce(conflict);
      expect(await controlLiveOx(id, "end", version)).toEqual(conflict);
      expect(query).toHaveBeenCalledTimes(3);
      expect(request.mock.calls).toEqual([
        [id, { action: "status" }],
        [id, { action: "prepare", version: "idle", mapTheme: "yeouido" }],
        [id, { action: "end", version }],
      ]);
    } finally {
      query.mockRestore();
    }
    request.mockRejectedValueOnce(new Error("private room details"));
    expect(await controlLiveOx(id, "status")).toEqual({
      success: false, message: expect.not.stringContaining("private room"),
    });
  });

  it("marks only transient status reads for a short retry, never commands or auth failures", async () => {
    const id = await course();
    const fetch = vi.fn<() => Promise<Response>>();
    vi.mocked(getCloudflareContext).mockReturnValue({
      env: { FINPLAY_ROOMS: { idFromName: (key: string) => key, get: () => ({ fetch }) } },
    });
    for (const status of [502, 503, 504]) {
      fetch.mockResolvedValueOnce(new Response(null, { status }));
      expect(await controlLiveOx(id, "status")).toMatchObject({ success: false, retryable: true });
    }
    for (const response of [
      ...[401, 403, 409, 429, 500].map((status) => new Response(null, { status })),
      new Response(null, { status: 503, headers: { "Retry-After": "20" } }),
      new Response(null, { status: 503, headers: { "cf-mitigated": "challenge" } }),
    ]) {
      fetch.mockResolvedValueOnce(response);
      expect(await controlLiveOx(id, "status")).toEqual({ success: false, message: expect.any(String) });
    }
    for (const action of ["prepare", "start", "end"] as const) {
      fetch.mockClear().mockResolvedValueOnce(new Response(null, { status: 503 }));
      expect(await controlLiveOx(id, action, version)).toEqual({ success: false, message: expect.any(String) });
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  });

  it("sends matching custom and seeded OX questions only to the internal binding", async () => {
    const id = await course(), otherClass = await course();
    const base = {
      createdBy: admin.id, isCustom: true, quizType: "ox", category: "investing", gradeTrack: "high",
      acceptedAnswersJson: ["X"], explanation: "마감 후에만 보이는 해설",
    } satisfies Omit<typeof schema.metaverseQuizzes.$inferInsert, "prompt">;
    await db.insert(schema.metaverseQuizzes).values([
      { ...base, prompt: "강사 공통" }, { ...base, prompt: "수업 전용", classId: id },
      { ...base, prompt: "다른 수업", classId: otherClass },
      { ...base, prompt: "다른 강사", createdBy: randomUUID() },
      { ...base, prompt: "다른 강사 수업", createdBy: randomUUID(), classId: id },
      { ...base, prompt: "비활성", isActive: false },
      { ...base, prompt: "중고등", gradeTrack: "middle" },
      { ...base, prompt: "다른 주제", category: "saving" },
      { ...base, prompt: "단답", quizType: "short" },
    ]);
    expect(await controlLiveOx(id, "start", version)).toEqual(active);
    const [target, body] = request.mock.calls[0]!;
    expect(target).toBe(id);
    expect(body).toMatchObject({ action: "start", mapTheme: "yeouido", version });
    const questions = body.questions!;
    expect(questions.slice(0, 2).map(q => q.prompt).sort()).toEqual(["강사 공통", "수업 전용"]);
    expect(questions.filter(q => q.explanation === base.explanation)).toHaveLength(2);
    const defaults = PROGRAM_QUIZZES.filter(q =>
      q.quizType === "ox" && q.gradeTrack === "high" && q.category === "investing");
    expect(questions.slice(2).map(q => q.prompt).sort()).toEqual(defaults.map(q => q.prompt).sort());
    expect(questions.every(q => q.answer === "O" || q.answer === "X")).toBe(true);
  });

  it("bounds the private pool even when an instructor imports hundreds of questions", async () => {
    const id = await course();
    await db.insert(schema.metaverseQuizzes).values(Array.from({ length: 205 }, (_, i) => ({
      classId: id, createdBy: admin.id, isCustom: true, quizType: "ox" as const,
      category: "investing" as const, gradeTrack: "high" as const, acceptedAnswersJson: ["O"],
      prompt: "실습 문제 " + i, explanation: "실습 문제 해설",
    })));
    expect(await controlLiveOx(id, "start", version)).toEqual(active);
    const pool = request.mock.calls[0]![1].questions!;
    expect(pool).toHaveLength(200);
    expect(new Set(pool.map(q => q.id)).size).toBe(200);
  });

  it("uses a legacy class's one grade and rejects a mix that cannot share graded questions", async () => {
    const id = await course({ metaverseProgram: null });
    for (const gradeTrack of ["elementary", "middle"] as const) {
      const guestId = randomUUID();
      await db.insert(schema.guests).values({
        id: guestId, classId: id, name: gradeTrack, nickname: gradeTrack,
        loginId: guestId, password: "fixture", mobilePhone: "", affiliation: "", grade: "",
      });
      await db.insert(schema.metaverseProfiles).values({ guestId, classId: id, gradeTrack });
      const response = await controlLiveOx(id, "start", version);
      expect(response.success).toBe(gradeTrack === "elementary");
    }
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]![1].mapTheme).toBe("campus");
    expect(request.mock.calls[0]![1].questions).toHaveLength(9);
  });
});
