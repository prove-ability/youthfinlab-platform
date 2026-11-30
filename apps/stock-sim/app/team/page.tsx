import "@repo/ui/workshop.css";
import { TeamMarketPrices } from "@/components/TeamMarketPrices";
import { WorkshopForm } from "@repo/ui/workshop-form";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, and } from "drizzle-orm";
import {
  db,
  dbWithTransaction,
  teamWorkshops,
  classes,
  guests,
} from "@repo/db";
import {
  assets,
  roles,
  market,
  total,
  capital,
  drawdown,
  validateDecision,
  allocationPercentages,
} from "@repo/db/team-market";
import { getSession } from "@/lib/session";

export default async function TeamPortfolio() {
  const user = await getSession();
  if (!user) redirect("/login");
  const member = await db.query.guests.findFirst({
    where: and(eq(guests.id, user.id), eq(guests.classId, user.classId)),
    columns: { id: true },
  });
  if (!member) redirect("/login");
  const record = await db.query.teamWorkshops.findFirst({
    where: eq(teamWorkshops.classId, user.classId),
  });
  const team = record?.state.teams.find((t) => t.members.includes(user.id));
  if (!team || !record)
    return (
      <main className="p-6">
        팀 편성을 기다리고 있습니다. 강사에게 확인해 주세요.{" "}
        <a href="/team">편성 현황 새로고침</a>
        <p>
          <a href="/team/help">팀 직책과 역할 살펴보기</a>
        </p>
      </main>
    );
  const round = record.state.round;
  const current = market[round]!;
  const weights = team.decision?.weights ?? allocationPercentages(team.values);
  const role = team.members.indexOf(user.id);
  async function submit(form: FormData) {
    "use server";
    try {
      const user = await getSession();
      if (!user) redirect("/login");
      const decision = validateDecision(
        assets.map((_, i) => Number(form.get("w" + i) || NaN)),
        String(form.get("reason") ?? ""),
      );
      await dbWithTransaction.transaction(async (tx) => {
        const [course] = await tx
          .select()
          .from(classes)
          .where(eq(classes.id, user.classId))
          .for("share");
        if (course?.status !== "active")
          throw new Error("진행 중인 수업에서 제출해 주세요.");
        const [member] = await tx
          .select({ id: guests.id })
          .from(guests)
          .where(and(eq(guests.id, user.id), eq(guests.classId, user.classId)))
          .for("share");
        if (!member) throw new Error("수업 참가자 정보를 확인해 주세요.");
        const [row] = await tx
          .select()
          .from(teamWorkshops)
          .where(eq(teamWorkshops.classId, user.classId))
          .for("update");
        const team = row?.state.teams.find((t) => t.members[0] === user.id);
        if (!team || !row || row.state.round !== round || round >= 4)
          throw new Error("현재 라운드와 CIO 권한을 확인해 주세요.");
        team.decision = decision;
        await tx
          .update(teamWorkshops)
          .set({ state: row.state })
          .where(eq(teamWorkshops.classId, user.classId));
      });
      revalidatePath("/team");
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
    <main className="workshop mx-auto max-w-2xl space-y-5 p-5">
      <h1>
        {team.name} · {roles[role]}
      </h1>
      <p>
        <a href={"/team/help#role-" + role}>{roles[role]} 역할 안내</a> ·{" "}
        <a href="/team/help">전체 직책 보기</a>
      </p>
      <h2>{round === 4 ? "최종 회고" : round + 1 + "라운드"}</h2>
      <p>{current.news}</p>
      <p>{current.indicators}</p>
      <TeamMarketPrices round={round} />
      <h2>팀 보유 자산</h2>
      {assets.map((asset, i) => (
        <div key={asset}>
          {asset} · 보유 {team.values[i]!.toLocaleString()}원
        </div>
      ))}
      <p>
        평가액 {total(team.values).toLocaleString()}원 · 누적{" "}
        {(100 * (total(team.values) / capital - 1)).toFixed(2)}% · 최대 낙폭{" "}
        {drawdown(team).toFixed(2)}%
      </p>
      {round < 4 && (
        <p role="status">
          {team.decision ? "CIO 제출 완료" : "팀 전략 논의 중"}
        </p>
      )}
      {team.decision && (
        <section>
          <h2>제출한 팀 전략</h2>
          <p>{team.decision.reason}</p>
          <p>
            {assets
              .map((asset, i) => asset + " " + team.decision!.weights[i] + "%")
              .join(" · ")}
          </p>
        </section>
      )}
      {role === 0 && round < 4 && (
        <WorkshopForm action={submit} key={round}>
          <fieldset>
            <legend>목표 비중 · 합계 100%</legend>
            {assets.map((asset, i) => (
              <label className="block py-2" key={asset}>
                {asset} (%){" "}
                <input
                  name={"w" + i}
                  type="number"
                  required
                  min={0}
                  max={100}
                  defaultValue={weights[i]}
                />
              </label>
            ))}
          </fieldset>
          <label className="block">
            판단 근거{" "}
            <textarea
              name="reason"
              required
              maxLength={500}
              defaultValue={team.decision?.reason}
            />
          </label>
          <button type="submit">팀 배분안 제출</button>
        </WorkshopForm>
      )}
      {team.history.map((r, i) => (
        <p key={i}>
          {i + 1}라운드 · {r.reason} ·{" "}
          {r.weights.map((w) => w.toFixed(0)).join(" / ")}% ·{" "}
          {total(r.values).toLocaleString()}원
        </p>
      ))}
      {round === 4 && (
        <section>
          <h2>팀별 최종 성과</h2>
          <ol>
            {[...record.state.teams]
              .sort((a, b) => total(b.values) - total(a.values))
              .map((t) => (
                <li key={t.name}>
                  {t.name} · 누적{" "}
                  {(100 * (total(t.values) / capital - 1)).toFixed(2)}% · 최대
                  낙폭 {drawdown(t).toFixed(2)}%
                </li>
              ))}
          </ol>
        </section>
      )}
      <a href="/team">시장과 제출 현황 새로고침</a>
    </main>
  );
}
