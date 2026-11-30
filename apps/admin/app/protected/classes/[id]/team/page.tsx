import "@repo/ui/workshop.css";
import { WorkshopForm } from "@repo/ui/workshop-form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, and, asc } from "drizzle-orm";
import {
  db,
  dbWithTransaction,
  classes,
  guests,
  teamWorkshops,
  classMarketScenarios,
} from "@repo/db";
import {
  capital,
  roles,
  total,
  drawdown,
  settle,
  market,
} from "@repo/db/team-market";
import { stackServerApp } from "@/stack/server";

export default async function WorkshopAdmin({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await stackServerApp.getUser();
  if (!user) notFound();
  const owned = and(
    eq(classes.id, id),
    eq(classes.createdBy, user.id),
    eq(classes.programType, "stock_game"),
  );
  const course = await db.query.classes.findFirst({ where: owned });
  if (!course) notFound();
  const record = await db.query.teamWorkshops.findFirst({
    where: eq(teamWorkshops.classId, id),
  });
  if (!record) notFound();
  const roster = await db
    .select({ id: guests.id, name: guests.name })
    .from(guests)
    .where(eq(guests.classId, id))
    .orderBy(asc(guests.name));
  const state = record.state;
  const available = roster.filter(
    (g) => !state?.teams.some((t) => t.members.includes(g.id)),
  );
  async function update(form: FormData) {
    "use server";
    try {
      const actor = await stackServerApp.getUser();
      if (!actor) notFound();
      await dbWithTransaction.transaction(async (tx) => {
        const [course] = await tx
          .select()
          .from(classes)
          .where(
            and(
              eq(classes.id, id),
              eq(classes.createdBy, actor.id),
              eq(classes.programType, "stock_game"),
            ),
          )
          .for("update");
        if (!course || course.status === "ended")
          throw new Error("진행 가능한 수업을 선택해 주세요.");
        const [record] = await tx
          .select()
          .from(teamWorkshops)
          .where(eq(teamWorkshops.classId, id))
          .for("update");
        if (!record) notFound();
        const state = record.state;
        if (form.get("operation") === "close") {
          if (course.status !== "active")
            throw new Error("수업을 시작한 후 마감해 주세요.");
          if (!state.teams.length)
            throw new Error("운용팀을 먼저 편성해 주세요.");
          settle(state, Number(form.get("round") ?? NaN));
          await tx
            .update(classes)
            .set({ currentDay: Math.min(state.round + 1, 4) })
            .where(eq(classes.id, id));
        } else {
          if (
            state.round ||
            (await tx.query.classMarketScenarios.findFirst({
              where: eq(classMarketScenarios.classId, id),
            }))
          )
            throw new Error("첫 라운드 마감 전에 팀을 편성해 주세요.");
          const members = roles.map((_, i) =>
            String(form.get("role" + i) ?? ""),
          );
          const selected = members.filter(Boolean);
          const name = String(form.get("name") ?? "").trim();
          const roster = await tx
            .select({ id: guests.id })
            .from(guests)
            .where(eq(guests.classId, id));
          if (
            !name ||
            name.length > 40 ||
            !members[0] ||
            new Set(selected).size !== selected.length ||
            selected.some(
              (m) =>
                !roster.some((g) => g.id === m) ||
                state.teams.some((t) => t.members.includes(m)),
            ) ||
            state.teams.some((t) => t.name === name)
          )
            throw new Error(
              "팀 이름과 중복되지 않는 역할 배정을 확인해 주세요.",
            );
          state.teams.push({
            name,
            members,
            values: [0, 0, 0, 0, capital],
            history: [],
          });
        }
        await tx
          .update(teamWorkshops)
          .set({ state })
          .where(eq(teamWorkshops.classId, id));
      });
      revalidatePath("/protected/classes/" + id + "/team");
      return "저장했습니다.";
    } catch (error) {
      if (
        error instanceof Error &&
        /^[가-힣]/.test(error.message) &&
        error.message.length < 120
      )
        return error.message;
      throw error;
    }
  }
  return (
    <main className="workshop mx-auto max-w-3xl space-y-6 p-6">
      <Link href={"/protected/classes/" + id}>수업으로</Link>
      <h1>{course.name} · 팀 자산운용</h1>
      {state.round === 0 && course.status !== "ended" && (
        <WorkshopForm action={update}>
          <fieldset>
            <legend>운용팀 편성</legend>
            <label>
              팀 이름 <input name="name" required maxLength={40} />
            </label>
            {roles.map((role, i) => (
              <label className="block py-2" key={role}>
                {role}{" "}
                <select name={"role" + i} required={i === 0}>
                  <option value="">선택</option>
                  {available.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button type="submit">팀 추가</button>
          </fieldset>
        </WorkshopForm>
      )}
      {state && (
        <>
          <h2>
            {state.round === 4 ? "최종 결과" : state.round + 1 + "라운드"}
          </h2>
          {state.teams.map((t) => (
            <section key={t.name}>
              <h3>{t.name}</h3>
              <p>
                {t.members
                  .map((id, i) =>
                    id
                      ? roles[i] +
                        " · " +
                        (roster.find((g) => g.id === id)?.name ?? "참가 종료")
                      : null,
                  )
                  .filter(Boolean)
                  .join(" / ")}
              </p>
              <p>
                {total(t.values).toLocaleString()}원 · 누적{" "}
                {(100 * (total(t.values) / capital - 1)).toFixed(2)}% · 최대
                낙폭 {drawdown(t).toFixed(2)}% ·{" "}
                {state.round < 4 && (t.decision ? "제출 완료" : "미제출")}
              </p>
              {t.history.map((r, i) => (
                <p key={i}>
                  {i + 1}라운드 · {r.reason} ·{" "}
                  {r.weights.map((w) => w.toFixed(0)).join(" / ")}%
                </p>
              ))}
            </section>
          ))}
          {course.status === "active" &&
            state.teams.length > 0 &&
            state.round < market.length - 1 && (
              <WorkshopForm action={update}>
                <p>
                  미제출 {state.teams.filter((t) => !t.decision).length}팀은
                  기존 보유 자산을 유지합니다.
                </p>
                <input type="hidden" name="round" value={state.round} />
                <input type="hidden" name="operation" value="close" />
                <button type="submit">라운드 마감 및 결과 공개</button>
              </WorkshopForm>
            )}
          <a href={"/protected/classes/" + id + "/team"}>현황 새로고침</a>
        </>
      )}
    </main>
  );
}
