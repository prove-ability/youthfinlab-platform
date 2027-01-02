"use client";

import { useEffect, useState } from "react";
import { getTownPageState, type TownStateDto } from "../actions/game";
import { ReportContents } from "./modals/ReportModal";

type LeaveReport = () => Promise<void>;

export function FinalReport({ state, leaveReport }: { state: TownStateDto; leaveReport: LeaveReport }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-6 [overflow-wrap:anywhere] sm:py-10">
      <header className="mb-6 border-b border-[var(--line)] pb-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[var(--primary-hover)]">핀플레이 · 수업 종료</p>
          <form action={leaveReport} className="print:hidden">
            <button type="submit" className="min-h-11 rounded-lg border border-[var(--edge)] px-4 text-sm font-semibold">
              로그아웃
            </button>
          </form>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">나의 금융 리포트</h1>
        <p className="mt-1 text-sm text-[var(--hint)]">
          {[state.className, state.nickname, `Day ${state.virtualDay}`].filter(Boolean).join(" · ")}
        </p>
      </header>
      <ReportContents state={state} />
    </main>
  );
}

// Only retry the signed read. The instructor's close operation and OX writes
// must never be replayed by a participant waiting for their final ledger.
export function RecoverReport({ profileId, leaveReport }: { profileId: string; leaveReport: LeaveReport }) {
  const [report, setReport] = useState<TownStateDto>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: number;
    async function read(retry: number) {
      try {
        const state = await getTownPageState();
        if (stopped) return;
        if (state.profileId === profileId && state.classStatus === "ended") {
          setReport(state);
          return;
        }
        // A rejected presence request may mean that the session changed.
        // Never render another participant's data or promote a live balance.
        setFailed(true);
      } catch {
        if (stopped) return;
        if (retry >= 2) {
          setFailed(true);
          return;
        }
        timer = window.setTimeout(() => void read(retry + 1), 600 * 2 ** retry + Math.random() * 400);
      }
    }
    // Stagger simultaneous requests from the class and skip a discarded mount.
    timer = window.setTimeout(() => void read(0), Math.random() * 250);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [profileId, attempt]);

  if (report?.profileId === profileId) return <FinalReport state={report} leaveReport={leaveReport} />;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6 text-center">
      <p role="status" className="text-base font-bold">
        {failed ? "수업 결과를 확인하지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요." : "수업 결과를 확인하고 있어요."}
      </p>
      {failed && (
        <button type="button" className="min-h-11 rounded-lg bg-[var(--primary)] px-4 font-bold text-[var(--on-primary)]"
          onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>
          리포트 다시 불러오기
        </button>
      )}
      <a href="/town" className="min-h-11 p-3 text-sm underline">수업 페이지 다시 열기</a>
    </main>
  );
}
