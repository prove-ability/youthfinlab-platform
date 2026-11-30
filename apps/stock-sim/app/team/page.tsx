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
  roleOutputs,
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
      <main className="workshop">
        팀 편성을 기다리고 있습니다. 강사에게 확인해 주세요.{" "}
        <a href="/team">편성 현황 새로고침</a>
        <p>
          <a href="/team/help">팀 직책과 역할 살펴보기</a>
        </p>
      </main>
    );
  const round = record.state.round;
  const current = market[round]!;
  const weights =
    team.decision?.weights ??
    team.reports?.[3]?.weights ??
    allocationPercentages(team.values);
  const reportVersion = team.reportVersion ?? 0;
  const role = team.members.indexOf(user.id);
  async function submit(form: FormData) {
    "use server";
    try {
      const user = await getSession();
      if (!user) redirect("/login");
      const reason = String(form.get("reason") ?? "").trim();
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
        const team = row?.state.teams.find((t) => t.members.includes(user.id));
        if (
          !team ||
          !row ||
          team.members.indexOf(user.id) !== role ||
          row.state.round !== round ||
          round >= 4
        )
          throw new Error("현재 라운드와 직책 권한을 확인해 주세요.");
        if (!reason || reason.length > 500)
          throw new Error("의견과 근거를 1~500자로 입력해 주세요.");
        const allocation =
          role === 0 || role === 3
            ? validateDecision(
                assets.map((_, i) => Number(form.get("w" + i) || NaN)),
                reason,
              )
            : undefined;
        if (role === 0) {
          if (team.members.some((id, i) => i > 0 && id && !team.reports?.[i]))
            throw new Error(
              "배정된 팀원의 의견이 모두 제출되면 검토 후 결정해 주세요.",
            );
          if ((team.reportVersion ?? 0) !== reportVersion)
            throw new Error(
              "새 의견이 도착했습니다. 팀 화면을 새로고침하고 검토해 주세요.",
            );
          team.decision = allocation!;
        } else {
          if (team.decision)
            throw new Error("최종안이 제출되어 의견 접수가 끝났습니다.");
          team.reports ??= {};
          team.reports[role] = allocation ?? { reason };
          team.reportVersion = (team.reportVersion ?? 0) + 1;
        }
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
      <nav className="workshop-jumps" aria-label="팀 화면 바로가기">
        {round < 4 && <a href="#team-reports">팀원 의견</a>}
        {round < 4 && (role === 0 || !team.decision) && <a href="#role-input">내 업무 입력</a>}
        <a href={"/team/help#role-" + role}>{roles[role]} 역할 안내</a>
        <a href="/team/help">전체 직책 보기</a>
      </nav>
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
      {round < 4 && (
        <section>
          <h2 id="team-reports" tabIndex={-1}>이번 라운드 팀원 의견</h2>
          <p>배정된 직책 {team.members.slice(1).filter(Boolean).length}개 중 {Object.keys(team.reports ?? {}).length}개 제출. CIO는 최신 의견을 확인한 뒤 최종안을 제출하세요.</p>
          {roles.slice(1).map((name, index) => {
            const i = index + 1;
            const report = team.reports?.[i];
            return (
              <div key={name}>
                <h3>{name}</h3>
                <p>
                  {report?.reason ?? (team.members[i] ? "제출 대기" : "미배정")}
                </p>
                {report?.weights && (
                  <p>
                    {assets
                      .map((asset, j) => asset + " " + report.weights![j] + "%")
                      .join(" · ")}
                  </p>
                )}
              </div>
            );
          })}
          <a href="/team">최신 의견 보기</a>
        </section>
      )}
      {round < 4 && (role === 0 || !team.decision) && (
        <WorkshopForm action={submit} key={round}>
          <h2 id="role-input" tabIndex={-1}>{roleOutputs[role]} 입력</h2>
          {(role === 0 || role === 3) && (
            <fieldset>
              <legend>목표 비중 · 합계 100%</legend>
              {assets.map((asset, i) => (
                <label className="block py-2" key={asset}>
                  {asset} (%){" "}
                  <input
                    name={"w" + i}
                    type="number"
                    inputMode="numeric"
                    required
                    min={0}
                    max={100}
                    defaultValue={weights[i]}
                  />
                </label>
              ))}
            </fieldset>
          )}
          <label className="block">
            {roleOutputs[role]}{" "}
            <textarea
              name="reason"
              required
              maxLength={500}
              defaultValue={
                role === 0
                  ? team.decision?.reason
                  : team.reports?.[role]?.reason
              }
            />
          </label>
          <button type="submit">
            {role === 0 ? "팀 배분안 제출" : "팀에 의견 제출"}
          </button>
        </WorkshopForm>
      )}
      {team.history.map((r, i) => (
        <p key={i}>
          {i + 1}라운드 · {r.reason} ·{" "}
          {r.weights.map((w) => w.toFixed(0)).join(" / ")}% ·{" "}
          {total(r.values).toLocaleString()}원
          {Object.entries(r.reports ?? {}).map(([index, report]) => (
            <span className="block" key={index}>
              {roles[Number(index)]} · {report.reason}
              {report.weights && " · " + report.weights.join(" / ") + "%"}
            </span>
          ))}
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
