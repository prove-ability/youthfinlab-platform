"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getMetaverseLiveSummary } from "@/actions/metaverseActions";
import { formatWon, AUDIENCE_META, programTitle } from "@repo/utils/metaverse";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
} from "lucide-react";

type LiveSummary = Exclude<
  Awaited<ReturnType<typeof getMetaverseLiveSummary>>,
  { success: boolean }
>;

const CLASS_SAVINGS_GOAL_PCT = 40;
const METAVERSE_PUBLIC_URL =
  process.env.NEXT_PUBLIC_METAVERSE_APP_URL ||
  "https://metaverse.youthfinlab.com";

export function MetaverseLiveBoard({
  initialSummary,
}: {
  initialSummary: LiveSummary;
}) {
  const [summary, setSummary] = useState<LiveSummary>(initialSummary);
  const [intervalMs, setIntervalMs] = useState<number>(5000);
  const [paused, setPaused] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>(() =>
    new Date().toLocaleTimeString("ko-KR", { hour12: false }),
  );
  const inFlightRef = useRef(false);
  const [lastCheckedAt, setLastCheckedAt] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement>(null);

  const refreshSummary = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);
    try {
      const next = await getMetaverseLiveSummary(initialSummary.classData.id);
      if (!("success" in next)) {
        setSummary(next);
        setLastUpdated(
          new Date().toLocaleTimeString("ko-KR", { hour12: false }),
        );
      }
    } catch {
      // 일시적 네트워크 오류 시 다음 폴링에서 재시도
    } finally {
      setLastCheckedAt(Date.now());
      inFlightRef.current = false;
      setRefreshing(false);
    }
  }, [initialSummary.classData.id]);

  useEffect(() => {
    if (paused || refreshing) return;
    // 수동 갱신도 다음 주기의 기준으로 삼고, 숨겨진 탭은 타이머를 중단합니다.
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const elapsed = Math.max(0, Date.now() - lastCheckedAt);
      timer = window.setTimeout(() => {
        if (!document.hidden) void refreshSummary();
      }, Math.max(0, intervalMs - elapsed));
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [paused, refreshing, intervalMs, lastCheckedAt, refreshSummary]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (containerRef.current ?? document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // 일부 브라우저 전체화면 제한 무시
    }
  };

  const totalQuizCount = useMemo(
    () =>
      summary.students.reduce(
        (acc, s) => acc + s.report.totalQuizAttempts,
        0,
      ),
    [summary.students],
  );

  const savingsGoalProgress = Math.min(
    100,
    Math.round((summary.avgSavingsRate / CLASS_SAVINGS_GOAL_PCT) * 100),
  );
  const goalAchieved = summary.avgSavingsRate >= CLASS_SAVINGS_GOAL_PCT;

  const sortedPersonas = useMemo(
    () => [...summary.personaDistribution].sort((a, b) => b.count - a.count),
    [summary.personaDistribution],
  );

  return (
    <div
      ref={containerRef}
      className="min-h-dvh bg-slate-950 p-5 text-white md:p-8"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        {/* 상단 교실 헤더 & 컨트롤 바 */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-slate-900/90 px-6 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={`/protected/metaverse/${summary.classData.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
              관리자 대시보드
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      paused ? "bg-amber-400" : "animate-pulse bg-emerald-400"
                    }`}
                  />
                  {paused ? "일시정지" : "LIVE 수업 현황판"}
                </span>
                <span className="text-xs text-slate-400">
                  최근 갱신 {lastUpdated}
                </span>
              </div>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">
                {summary.classData.name}
              </h1>
              {summary.classData.metaverseProgram && (
                <p className="mt-1 text-sm font-medium text-emerald-200">
                  {AUDIENCE_META[summary.classData.metaverseProgram.audience].label}
                  {" · "}{programTitle(summary.classData.metaverseProgram)}
                  {" · "}{summary.classData.metaverseProgram.durationMinutes}분
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* 수업 코드 대형 배지 */}
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-right">
              <p className="text-[11px] font-medium text-emerald-200">
                접속 주소: {METAVERSE_PUBLIC_URL.replace(/^https?:\/\//, "")}
              </p>
              <p className="font-mono text-lg font-extrabold tracking-wider text-white">
                코드: {summary.classData.code}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHideAmounts((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              title="참여자별 보유 금액 표시 여부 전환"
            >
              {hideAmounts ? (
                <>
                  <EyeOff className="h-4 w-4 text-amber-300" />
                  개인 금액 숨김
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 text-emerald-300" />
                  개인 금액 표시
                </>
              )}
            </button>

            <select
              aria-label="자동 갱신 주기"
              value={intervalMs}
              onChange={(e) => setIntervalMs(Number(e.target.value))}
              className="rounded-xl border border-white/15 bg-slate-800 px-3 py-2 text-xs font-semibold text-white"
            >
              <option value={5000}>5초마다 갱신</option>
              <option value={10000}>10초마다 갱신</option>
              <option value={30000}>30초마다 갱신</option>
            </select>

            <button
              type="button"
              onClick={() => setPaused((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              {paused ? (
                <>
                  <Play className="h-4 w-4" />
                  재개
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  일시정지
                </>
              )}
            </button>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => void refreshSummary()}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              새로고침
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-4 w-4" />
                  전체화면 종료
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" />
                  전체화면
                </>
              )}
            </button>
          </div>
        </header>

        {/* 초대형 4대 핵심 지표 */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-white/10 bg-slate-900 p-6">
            <p className="text-sm font-medium text-slate-400">참여자 수</p>
            <p className="mt-2 text-4xl font-extrabold text-violet-300 md:text-5xl">
              {summary.participantCount}
              <span className="ml-1 text-xl font-semibold text-slate-400">
                명
              </span>
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900 p-6">
            <p className="text-sm font-medium text-slate-400">
              우리 반 평균 저축률
            </p>
            <p className="mt-2 text-4xl font-extrabold text-emerald-400 md:text-5xl">
              {summary.avgSavingsRate}%
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900 p-6">
            <p className="text-sm font-medium text-slate-400">
              우리 반 평균 퀴즈 정답률
            </p>
            <p className="mt-2 text-4xl font-extrabold text-sky-400 md:text-5xl">
              {summary.avgQuizAccuracy}%
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900 p-6">
            <p className="text-sm font-medium text-slate-400">
              {hideAmounts ? "우리 반 누적 퀴즈 풀이" : "우리 반 평균 총자산"}
            </p>
            <p className="mt-2 text-4xl font-extrabold text-amber-300 md:text-5xl">
              {hideAmounts
                ? `${totalQuizCount}회`
                : formatWon(summary.avgTotalAssets)}
            </p>
          </div>
        </section>

        {/* 우리 반 공동 저축 미션 바 */}
        <section className="rounded-3xl border border-emerald-400/25 bg-gradient-to-r from-emerald-950/90 via-slate-900 to-teal-950/90 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                CLASS CO-OP MISSION
              </p>
              <h2 className="mt-1 text-xl font-extrabold md:text-2xl">
                {goalAchieved
                  ? `🎉 미션 달성! 우리 반 평균 저축률 ${summary.avgSavingsRate}%를 돌파했어요!`
                  : `🎯 우리 반 공동 목표: 평균 저축률 ${CLASS_SAVINGS_GOAL_PCT}% 함께 달성하기!`}
              </h2>
            </div>
            <span className="rounded-2xl bg-emerald-500/20 px-4 py-2 text-lg font-extrabold text-emerald-300">
              {summary.avgSavingsRate}% / {CLASS_SAVINGS_GOAL_PCT}%
            </span>
          </div>
          <div className="mt-4 h-4 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-700"
              style={{ width: `${savingsGoalProgress}%` }}
            />
          </div>
        </section>

        {/* 하단 2열: 소비 성향 분포 + 실시간 참여 학생 현황 */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* 소비 성향 분포 */}
          <section className="rounded-3xl border border-white/10 bg-slate-900 p-6 lg:col-span-5">
            <h2 className="text-lg font-bold">📊 우리 반 소비 성향 분포</h2>
            {sortedPersonas.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                참여자가 입장해 활동을 시작하면 소비 성향 분포가 실시간으로 표시됩니다.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {sortedPersonas.map((item) => {
                  const pct =
                    summary.participantCount > 0
                      ? Math.round(
                          (item.count / summary.participantCount) * 100,
                        )
                      : 0;
                  return (
                    <div key={item.code}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-bold text-slate-100">
                          {item.badge} {item.title}
                        </span>
                        <span className="font-semibold text-emerald-300">
                          {item.count}명 ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-violet-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 실시간 활동 학생 그리드 */}
          <section className="rounded-3xl border border-white/10 bg-slate-900 p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                🧑‍🎓 실시간 타운 탐험 현황 ({summary.students.length}명)
              </h2>
              <span className="text-xs text-slate-400">
                최근 활동 순 정렬
              </span>
            </div>

            {summary.students.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                아직 입장한 참여자가 없습니다. 상단 수업 코드({summary.classData.code})로 초대해 보세요.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {summary.students.map((student) => (
                  <article
                    key={student.profileId}
                    className="rounded-2xl border border-white/10 bg-slate-800/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-base font-extrabold text-white">
                        {student.nickname}
                      </span>
                      <span className="max-w-[60%] shrink-0 break-keep rounded-xl bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                        {!summary.classData.metaverseProgram && `${student.programLabel} · `}D{student.virtualDay}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-violet-300">
                      {student.report.personaBadge}{" "}
                      {student.report.personaTitle}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs text-slate-300">
                      <span>저축률 {student.report.savingsRate}%</span>
                      <span>
                        퀴즈 {student.report.correctQuizCount}/
                        {student.report.totalQuizAttempts}
                      </span>
                      {!hideAmounts && (
                        <span className="font-bold text-amber-300">
                          {formatWon(student.report.totalAssets)}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
