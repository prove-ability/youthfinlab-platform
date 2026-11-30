import { it, expect, beforeAll, afterAll } from "vitest";
import { createRequire } from "node:module";
import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { eq } from "drizzle-orm";
import { db, engine } from "./database";
import { admin, createSession } from "./identity";
import * as schema from "../packages/db/src/schema";
import {
  createClass,
  incrementDayAndPayAllowance,
} from "../apps/admin/src/actions/classActions";
import Admin from "../apps/admin/app/protected/classes/[id]/team/page";
import Student from "../apps/stock-sim/app/team/page";
import { WorkshopForm } from "../packages/ui/src/workshop-form";

const { generateDrizzleJson, generateMigration } = createRequire(
  import.meta.url,
)("drizzle-kit/api");
beforeAll(async () => {
  for (const sql of await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  ))
    await engine.exec(sql);
});
afterAll(() => engine.close());
type Action = (data: FormData) => Promise<string>;
function forms(node: ReactNode): Action[] {
  if (Array.isArray(node)) return node.flatMap(forms);
  if (!isValidElement<{ action: Action; children: ReactNode }>(node)) return [];
  return node.type === WorkshopForm
    ? [node.props.action]
    : forms(node.props.children);
}
function form(fields: Record<string, string>) {
  const result = new FormData();
  for (const [key, value] of Object.entries(fields)) result.set(key, value);
  return result;
}
it("runs a two-team workshop through the real class, instructor and participant actions", async () => {
  const [client] = await db
    .insert(schema.clients)
    .values({ name: "교육", createdBy: admin.id })
    .returning();
  const [manager] = await db
    .insert(schema.managers)
    .values({ name: "강사", clientId: client.id, createdBy: admin.id })
    .returning();
  await createClass(
    form({
      name: "자산운용 실습",
      eventMode: "team",
      programType: "stock_game",
      clientId: client.id,
      managerId: manager.id,
    }),
  );
  const course = await db.query.classes.findFirst();
  const id = course!.id;
  const roster = await db
    .insert(schema.guests)
    .values(
      ["CIO A", "매크로", "CIO B", "주식", "배분", "리스크"].map((name) => ({
        classId: id,
        name,
        loginId: name,
        password: "test",
        affiliation: "",
        grade: "",
        mobilePhone: "",
      })),
    )
    .returning();
  const instructor = () => Admin({ params: Promise.resolve({ id }) });
  const enroll = forms(await instructor())[0]!;
  expect(
    await enroll(
      form({
        name: "A",
        role0: roster[0].id,
        role1: roster[1].id,
        role2: roster[3].id,
        role3: roster[4].id,
        role4: roster[5].id,
      }),
    ),
  ).toContain("저장");
  expect(await enroll(form({ name: "B", role0: roster[0].id }))).toContain(
    "중복",
  );
  expect(await enroll(form({ name: "B", role0: roster[2].id }))).toContain(
    "저장",
  );
  await db
    .update(schema.classes)
    .set({ status: "active" })
    .where(eq(schema.classes.id, id));
  const teacher = await instructor();
  const close = forms(teacher).at(-1)!;
  await createSession(roster[0]);
  const opening = await Student();
  expect(renderToStaticMarkup(opening)).not.toContain("수출 회복");
  const submit = forms(opening)[0]!;
  const decision = form({
    w0: "100",
    w1: "0",
    w2: "0",
    w3: "0",
    w4: "0",
    reason: "경기 회복",
  });
  expect(await submit(decision)).toContain("모두 제출");
  await createSession(roster[1]);
  const macro = forms(await Student())[0]!;
  expect(await submit(decision)).toContain("권한");
  for (const i of [1, 3, 4, 5]) {
    await createSession(roster[i]);
    const report = forms(await Student())[0]!;
    decision.set("reason", "팀원 의견 " + i);
    expect(await report(decision)).toContain("저장");
  }
  await createSession(roster[0]);
  expect(await submit(decision)).toContain("새 의견");
  const review = await Student();
  for (const i of [1, 3, 4, 5])
    expect(renderToStaticMarkup(review)).toContain("팀원 의견 " + i);
  await createSession(roster[2]);
  expect(renderToStaticMarkup(await Student())).not.toContain("팀원 의견 1");
  await createSession(roster[0]);
  decision.set("reason","검토 후 최종 결정");
  expect(await forms(review)[0]!(decision)).toContain("저장");
  await createSession(roster[1]);
  expect(await macro(decision)).toContain("접수가 끝");
  await createSession(roster[0]);
  expect(await close(form({ operation: "close", round: "0" }))).toContain(
    "저장",
  );
  expect(await close(form({ operation: "close", round: "0" }))).toContain(
    "변경",
  );
  expect(await submit(decision)).toContain("라운드");
  expect((await incrementDayAndPayAllowance(id)).success).toBe(false);
  for (const round of ["1", "2", "3"])
    await close(form({ operation: "close", round }));
  const results = renderToStaticMarkup(await Student());
  expect(results).toContain("팀별 최종 성과");
  expect(results).toContain("11.00");
  expect(results).toContain("팀원 의견 4");
  expect(results).toContain("검토 후 최종 결정");
  expect(forms(await Student())).toHaveLength(0);
});
