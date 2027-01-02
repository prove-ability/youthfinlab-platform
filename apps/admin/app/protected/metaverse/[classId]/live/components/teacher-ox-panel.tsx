"use client";

import { useEffect, useRef, useState } from "react";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, MapPin, Play, Users } from "lucide-react";
import type { LiveOxAction, TeacherOxState } from "@repo/utils/metaverse";
import { controlLiveOx } from "@/actions/metaverseActions";

type Command = Exclude<LiveOxAction, "status">;
class OxConnectionError extends Error {}
const REVIEW_MS = 4_000;
const primary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-300 px-3 py-2 text-sm text-slate-950 hover:bg-emerald-200 disabled:hover:bg-emerald-300 sm:px-5 sm:text-base";
const secondary = "min-h-12 rounded-xl border border-slate-500 px-3 py-2 text-sm text-slate-100 hover:bg-slate-800 sm:px-4 sm:text-base";

async function request(classId: string, action: LiveOxAction, version?: string) {
  const sentAt = performance.now();
  const response = await controlLiveOx(classId, action, version).catch((error: unknown) => {
    if (unstable_isUnrecognizedActionError(error)) throw error;
    return null;
  });
  if (!response) throw new OxConnectionError("실시간 OX에 연결할 수 없습니다. 다시 시도해 주세요.");
  if (!response.success) {
    if (action === "status" && response.retryable) throw new OxConnectionError(response.message);
    throw new Error(response.message);
  }
  const receivedAt = performance.now();
  // Estimate only the return trip, bounded because the action can queue
  // behind a roster refresh. Never advance the visible clock or review lock.
  const pollAt = receivedAt + (response.state.endsAt - response.state.serverNow) -
    Math.min(250, (receivedAt - sentAt) / 2);
  return { ...response.state, receivedAt, pollAt };
}

// Keep a slow read from replacing the reply to a teacher's command. A retry
// must fetch the room state, never repeat a command after a lost response.
function useTeacherOx(classId: string) {
  const client = useQueryClient();
  const queryKey = ["finplay-ox", classId];
  const command = useMutation({
    mutationFn: ({ action, version }: { action: Command; version: string }) =>
      request(classId, action, version),
    onMutate: () => client.cancelQueries({ queryKey }),
    onSuccess: (state) => client.setQueryData(queryKey, state),
    retry: false,
  });
  const status = useQuery({
    queryKey,
    queryFn: () => request(classId, "status"),
    enabled: !command.isPending,
    staleTime: 0,
    gcTime: 0,
    // One lost status reply at the deadline should not cost the 10s outage
    // interval. Never replay a command or retry expired builds or room conflicts.
    retry: (failures, error) =>
      failures === 0 && error instanceof OxConnectionError && !client.getQueryState(queryKey)?.error,
    retryDelay: 400,
    refetchOnWindowFocus: "always",
    refetchIntervalInBackground: false,
    refetchInterval: ({ state: { data, error } }) => {
      if (unstable_isUnrecognizedActionError(error)) return false;
      if (error) return 10_000;
      if (data?.phase !== "playing") return 6_000;
      return Math.max(250, Math.min(1_500, data.pollAt - performance.now()));
    },
  });
  return { command, status };
}

// The classroom clock is authoritative, even if a projector has the wrong time.
function useClock(state?: TeacherOxState & { receivedAt: number }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!state || (state.phase !== "playing" && state.phase !== "result")) return;
    const { serverNow, receivedAt, endsAt } = state;
    const deadline = state.phase === "result" ? endsAt + REVIEW_MS : endsAt;
    let timer: number;
    function tick() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const time = serverNow + performance.now() - receivedAt;
      setNow(time);
      if (time < deadline) timer = window.setTimeout(tick, (deadline - time) % 1000 + 10);
    }
    timer = window.setTimeout(tick, 0);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [state]);
  return Math.max(state?.serverNow ?? 0, now);
}

function Results({ state }: { state: TeacherOxState }) {
  const { result, answered, participants } = state;
  if (!result) return null;
  const percent = answered ? Math.round(1000 * result.correct / answered) / 10 : null;
  return (
    <div className="mt-4 grid gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,1fr)] lg:gap-5">
      <div className="min-w-0">
        <h3 className="flex items-center gap-3 text-2xl font-bold">
          정답
          <span className={result.answer === "O" ? "text-sky-300" : "text-rose-300"}>
            {result.answer}
          </span>
        </h3>
        <p className="mt-2 leading-relaxed text-slate-200 sm:text-lg">{result.explanation}</p>
      </div>
      <div className="border-slate-700 max-lg:order-first max-lg:border-b max-lg:pb-4 lg:border-l lg:pl-6">
        <p className="flex flex-wrap items-baseline gap-x-3 font-bold text-emerald-300">
          이번 문제 정답률
          <strong className="text-4xl">{percent === null ? "응답 없음" : `${percent}%`}</strong>
        </p>
        <p className="mt-1 text-slate-200">응답 {answered}명 중 정답 {result.correct}명</p>
        <div aria-hidden="true" className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-500">
          <div className="bg-sky-400" style={{ width: `${100 * result.O / (participants || 1)}%` }} />
          <div className="bg-rose-400" style={{ width: `${100 * result.X / (participants || 1)}%` }} />
        </div>
        <p className="mt-2 flex flex-wrap justify-between gap-2 font-semibold">
          <span className="text-sky-300">O {result.O}명</span>
          <span className="text-rose-300">X {result.X}명</span>
          <span className="text-slate-300">미선택 {result.missed}명</span>
        </p>
      </div>
    </div>
  );
}

export function TeacherOxPanel({ classId }: { classId: string }) {
  const { status, command } = useTeacherOx(classId);
  const state = status.data;
  const now = useClock(state);
  const playing = state?.phase === "playing";
  const result = state?.phase === "result";
  const starting = playing && now < state.startsAt;
  const remaining = playing ? Math.ceil(((starting ? state.startsAt : state.endsAt) - now) / 1000) : 0;
  const review = result ? Math.max(0, Math.ceil((state.endsAt + REVIEW_MS - now) / 1000)) : 0;
  const error = status.error ?? command.error;
  const stale = unstable_isUnrecognizedActionError(status.error) || unstable_isUnrecognizedActionError(command.error);
  const blocked = command.isPending || !!status.error || stale || review > 0;
  const submitting = useRef(false);
  const send = (action: Command) => {
    if (!state || blocked || submitting.current) return;
    submitting.current = true;
    command.mutate({ action, version: state.version }, {
      onSettled: () => { submitting.current = false; },
    });
  };

  return (
    <section aria-labelledby="teacher-ox" className="min-w-0 rounded-3xl border border-emerald-400/40 bg-slate-900 p-3 break-keep tabular-nums [overflow-wrap:anywhere] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="teacher-ox" className="font-bold text-emerald-300 max-sm:text-lg!">함께 푸는 OX</h2>
        {state && !status.error && (
          <p className="flex items-center gap-2 font-semibold max-sm:text-sm">
            <Users size={18} aria-hidden="true" />
            접속 중 {state.connected}명
          </p>
        )}
      </div>
      {!state && status.isPending && <p role="status" className="mt-4">접속 인원을 확인하고 있습니다.</p>}
      {state && (
        <>
          <div role="status" aria-atomic="true" className="mt-3 sm:mt-5">
            {state.phase === "idle" && <p>참여자를 OX 광장에 모은 뒤 모두에게 같은 문제를 출제하세요.</p>}
            {state.phase === "lobby" && <p>시작하면 3초 뒤 모두에게 같은 문제가 공개됩니다. 20초 안에 O 또는 X 발판으로 이동하세요.</p>}
            {starting && <p className="text-2xl font-bold">곧 {state.number}번 문제가 시작됩니다.</p>}
            {((playing && !starting) || result) && (
              <p className="text-lg leading-snug font-bold sm:text-3xl">
                <span className="mr-2 text-emerald-300">{state.number}.</span> {state.prompt}
              </p>
            )}
            {result && <Results state={state} />}
          </div>

          {playing ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-700 pt-4">
              <p role="timer" className="flex items-baseline gap-3 font-semibold">
                {remaining > 0 ? (
                  <>
                    {starting ? "시작까지" : "남은 시간"}
                    <span className={`text-4xl ${remaining <= 5 ? "text-amber-300" : "text-white"}`}>{remaining}초</span>
                  </>
                ) : "응답 집계 중"}
              </p>
              {!starting && <p className="text-xl font-semibold">현재 선택 {state.answered} / {state.participants}명</p>}
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-3">
              {state.phase === "idle" ? (
                <button type="button" disabled={blocked} onClick={() => send("prepare")} className={primary}>
                  <MapPin size={19} aria-hidden="true" /> OX 광장에 모으기
                </button>
              ) : (
                <>
                  <button type="button" disabled={blocked || !state.connected} onClick={() => send("start")} className={primary}>
                    {result ? <ArrowRight size={19} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                    {result ? "다음 문제 시작" : "첫 문제 시작"}
                  </button>
                  <button type="button" disabled={blocked} onClick={() => send("end")} className={secondary}>
                    함께 풀기 종료
                  </button>
                  {review > 0 && <span role="timer" className="text-slate-300">해설 읽는 중 · {review}초</span>}
                  {!state.connected && <p className="text-slate-300">참여자가 접속하면 시작할 수 있습니다.</p>}
                </>
              )}
            </div>
          )}
        </>
      )}
      {stale ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-amber-200">
          <p role="alert">현황판이 업데이트됐습니다. 새로고침하면 진행 중인 수업에 다시 연결됩니다.</p>
          <button type="button" className={primary} onClick={() => window.location.reload()}>
            현황판 새로고침
          </button>
        </div>
      ) : error && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-amber-200">
          <p role="alert">{error.message}</p>
          <button type="button" className={secondary} disabled={status.isFetching} onClick={() => {
            command.reset();
            void status.refetch();
          }}>상태 다시 확인</button>
        </div>
      )}
    </section>
  );
}
