"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatWon, type LiveOxPad, type StudentOxState } from "@repo/utils/metaverse";
import { submitQuizAnswer, type SubmitQuizResult } from "../../actions/game";
import { OX_REVIEW_MS } from "../../lib/ox-timer";
import type { OxAttempt, useClassroom } from "@/lib/classroom";

type Reward = { amount: number } | { error: string; expired?: boolean };

const delay = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

// The clock controls movement and presentation only. The room decides the
// answer at the shared deadline, including when a tab is temporarily hidden.
export function useLiveOx(
  { ox: round, oxVersion, connected, recovery, acknowledge, ended }: ReturnType<typeof useClassroom>,
  onReward: (result: SubmitQuizResult, current: boolean) => void,
) {
  const [tick, setTick] = useState(0);
  const [history, setHistory] = useState<Record<string, Reward | undefined>>({});
  const pending = useRef(new Map<string, OxAttempt>());
  const saved = useRef(new Set<string>());
  const saving = useRef(false);
  const playing = round?.phase === "playing";
  const now = Math.max(tick, round?.serverNow ?? 0);
  const preparing = playing && now < round.startsAt;
  const remaining = playing ? Math.max(0, Math.ceil(((preparing ? round.startsAt : round.endsAt) - now) / 1000)) : 0;
  const reviewing = round?.phase === "result" && now < round.endsAt + OX_REVIEW_MS;
  const locked = reviewing || (playing && (preparing || !remaining || !connected));

  useEffect(() => {
    if (!round || round.phase === "lobby") return;
    let timeout: number;
    const sync = () => {
      window.clearTimeout(timeout);
      if (document.hidden) return;
      const time = Date.now();
      setTick(time);
      const until = round.phase === "result"
        ? round.endsAt + OX_REVIEW_MS
        : time < round.startsAt ? round.startsAt : round.endsAt;
      if (time < until) timeout = window.setTimeout(sync, (until - time - 1) % 1000 + 1);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [round]);

  const receipt = round?.result?.receipt;
  const quizId = round?.quizId;
  const activeReceipt = useRef<string | undefined>(undefined);
  const queuedBatch = useRef<typeof recovery>(null);
  const [dismissed, setDismissed] = useState<typeof recovery>(null);
  const [failed, setFailed] = useState<OxAttempt | null>(null);

  // The server has settled these receipts. A delayed submit or retry must
  // not send another game action while navigating to the final report.
  useEffect(() => {
    if (ended) pending.current.clear();
  }, [ended]);

  // A lost response can mean the write already committed. Retry with the
  // same signed ID, and hold later results until the streak is up to date.
  const flush = useCallback(async (manual = false) => {
    if (saving.current) return;
    saving.current = true;
    try {
      for (const [id, attempt] of pending.current) {
        const display = (entry?: Reward) => setHistory(prev => ({ ...prev, [id]: entry }));
        if (manual) display();
        else await delay(Math.random() * 2000);
        manual = false;
        const submit = async () => pending.current.has(id)
          ? submitQuizAnswer({ quizId: attempt.quizId, classRound: attempt.classRound, usedHint: false })
          : null;
        const result = await submit().catch(async () => {
          await delay(500 + Math.random() * 500);
          return submit();
        }).catch(() => ({ success: false as const, error: "보상을 기록하지 못했어요." }));
        if (!result || !pending.current.has(id)) return;
        if (!result.success) {
          if ("expired" in result && result.expired) {
            pending.current.delete(id);
            display({ error: result.error, expired: true });
            setFailed(null);
            continue;
          }
          display({ error: result.error });
          setFailed(attempt);
          return;
        }
        pending.current.delete(id);
        saved.current.add(id);
        acknowledge(id);
        onReward(result, activeReceipt.current === id);
        display({ amount: result.rewardEarned });
        setFailed(null);
      }
    } finally {
      saving.current = false;
    }
  }, [acknowledge, onReward]);

  useEffect(() => {
    activeReceipt.current = receipt?.id;
    if (!connected) return;
    const enqueue = (attempt: OxAttempt) => {
      const id = attempt.classRound.id;
      if (saved.current.has(id)) acknowledge(id);
      else pending.current.set(id, attempt);
    };
    if (recovery && queuedBatch.current !== recovery) {
      queuedBatch.current = recovery;
      for (const attempt of recovery.attempts) enqueue(attempt);
    }
    if (receipt && quizId) enqueue({ quizId, number: round?.number, classRound: receipt });
    void flush();
  }, [connected, recovery, receipt, quizId, round?.number, acknowledge, flush]);

  const visible = recovery && recovery !== dismissed && recovery.version === oxVersion
    ? recovery.attempts : [];
  const blocked = failed && failed.classRound.id !== receipt?.id ? failed : null;
  const attempts = blocked && !visible.some(a => a.classRound.id === blocked.classRound.id)
    ? [blocked, ...visible] : visible;
  const restored = attempts.map(a => ({ ...a, reward: history[a.classRound.id] }));

  return {
    playing, locked, reviewing, preparing, remaining, restored,
    dismissRecovery: () => setDismissed(recovery),
    reward: receipt ? history[receipt.id] : undefined,
    retry: () => { void flush(true); },
  };
}

export function OxRecoveryNotice({ clock, standalone = false }: {
  clock: ReturnType<typeof useLiveOx>;
  standalone?: boolean;
}) {
  const { restored } = clock;
  if (!restored.length) return null;
  const failed = restored.find(a => a.reward && "error" in a.reward && !a.reward.expired);
  const expired = restored.some(a => a.reward && "error" in a.reward && a.reward.expired);
  const settled = restored.every(a => a.reward);
  const status = failed ? "저장 실패" : !settled ? "확인 중" : expired ? "복구 시간 만료 포함" : "확인 완료";
  const rows = restored.map(({ number, classRound: r, reward }) => (
    <p key={r.id} className="break-keep">
      {number ? `${number}번` : "이전 문제"} · {r.livePad
        ? `내 답 ${r.livePad} · ${r.livePad === r.liveAnswer ? "정답" : "오답"}` : "미선택"}
      {" · "}{!reward ? "보상 확인 중" : "amount" in reward
        ? `보상 ${formatWon(reward.amount)}` : reward.expired ? reward.error : "저장 실패"}
    </p>
  ));
  const label = `OX 답안 기록 · ${rows.length}문제`;
  return (
    <section aria-label="이전 OX 답안" className={standalone ? "fp-round text-sm" : "mt-2 border-t border-slate-200 pt-2"}>
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
        <div className="min-w-0 flex-1">
          <div role="status" aria-atomic="true">
            {standalone && <h2 className="mb-1 text-sm font-extrabold text-slate-900">{label}</h2>}
            {standalone || rows.length === 1 ? rows : <p>{label} · {status}</p>}
          </div>
          {!standalone && rows.length > 1 && (
            <details>
              <summary className="cursor-pointer py-2 text-emerald-800">문항별 답과 보상 보기</summary>
              {rows}
            </details>
          )}
        </div>
        {failed ? (
          <button type="button" className="min-h-11 shrink-0 rounded-lg border px-3" onClick={clock.retry}>다시 시도</button>
        ) : standalone && settled && (
          <button type="button" className="min-h-11 shrink-0 rounded-lg bg-[var(--primary)] px-4 font-bold text-[var(--on-primary)]"
            onClick={clock.dismissRecovery}>확인</button>
        )}
      </div>
    </section>
  );
}

export function LiveOxPanel({ round, clock, pad, connected, immersive, onViewDay }: {
  round: StudentOxState;
  clock: ReturnType<typeof useLiveOx>;
  pad: LiveOxPad | null;
  connected: boolean;
  immersive: boolean;
  onViewDay?: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { preparing, remaining, playing, reviewing, reward, locked } = clock;
  const result = round.result;
  const expanded = !immersive || !collapsed || locked;
  if (round.phase === "lobby") {
    return (
      <section className="fp-round text-sm" role="status">
        <h2 className="font-extrabold">함께 푸는 OX · 강사 출제 대기 중</h2>
        <p className="mt-1 text-xs font-medium">
          {connected ? "문제가 나오면 왼쪽 O 또는 오른쪽 X 발판으로 걸어가세요." : "수업에 다시 연결하고 있어요."}
        </p>
      </section>
    );
  }
  return (
    <>
      {!locked && (immersive || onViewDay) && (
        <div className="mx-auto flex flex-wrap justify-center gap-2">
          {immersive && (
            <button type="button" aria-expanded={expanded} aria-controls="campus-ox"
              onClick={() => setCollapsed(value => !value)} className="fp-quiz-toggle">
              {result ? "OX 해설" : "OX 문제"} {expanded ? "접기" : "펼치기"}
              {!expanded && playing && ` · ${remaining}초 · ${pad ? pad + " 발판" : "발판 밖"}`}
            </button>
          )}
          {onViewDay && (
            <button type="button" className="fp-quiz-toggle" onClick={onViewDay}>하루 정산 보기</button>
          )}
        </div>
      )}
      <section id="campus-ox" hidden={!expanded} className="fp-round text-sm">
        {result ? (
          <>
            <div role="status" aria-atomic="true">
              <h2 className="fp-answer text-base font-extrabold">
                <span className="fp-answer-symbol" aria-hidden="true" data-answer={result.answer}>{result.answer}</span>
                시간 종료 · 정답은 {result.answer}입니다
              </h2>
              <p className="mt-1 break-keep leading-relaxed">{result.explanation}</p>
              <p className="mt-2 text-xs font-bold">
                {!result.receipt ? "참여하지 않은 문제입니다."
                  : result.pad ? `내 위치 ${result.pad} · ${result.pad === result.answer ? "정답" : "오답"}`
                  : "발판 밖 · 미선택"}
                {result.receipt && (!reward ? " · 보상 확인 중" : "amount" in reward ? " · 보상 " + formatWon(reward.amount) : "")}
              </p>
            </div>
            {reviewing && <p className="mt-2 text-xs font-semibold text-emerald-800">해설을 읽는 동안 잠시 이동을 멈춥니다.</p>}
            {reward && "error" in reward && (
              <div className="mt-1 flex items-center justify-between gap-2 text-xs font-semibold" role="alert">
                <span>{reward.error}</span>
                <button className="min-h-11 shrink-0 rounded-lg border px-3" type="button" onClick={clock.retry}>다시 시도</button>
              </div>
            )}
            <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">{round.prompt}</p>
          </>
        ) : (
          <>
            <div className="fp-time-track" data-ending={!preparing && remaining <= 5} aria-hidden="true">
              <div style={{ transform: `scaleX(${preparing ? 1 : Math.min(1, remaining * 1000 / (round.endsAt - round.startsAt))})` }} />
            </div>
            <div className="flex flex-wrap items-center gap-2 font-bold">
              <span className="fp-clock" data-ending={!preparing && remaining <= 5}>
                {preparing ? `${remaining}초 후 시작` : remaining ? `남은 시간 ${remaining}초` : "시간 종료"}
              </span>
              {!preparing && remaining > 0 && <span role="status" className="fp-standing" data-answer={pad}>
                {pad ? `현재 위치 · ${pad} 발판` : "발판 밖"}
              </span>}
              <span className="text-xs text-slate-600">함께 푸는 OX · {round.number}번</span>
            </div>
            <h2 role="status" className="mt-2 break-keep font-extrabold sm:text-base">
              {preparing ? "가운데에서 시작해요. 이동할 준비를 해 주세요." : round.prompt}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-700">
              {!connected ? "수업에 다시 연결하고 있어요. 마지막으로 전송된 위치가 답이 됩니다."
                : remaining ? "왼쪽 O 또는 오른쪽 X로 이동하세요. 0초에 선 칸이 답입니다."
                : "모두의 답을 확인하고 있어요."}
            </p>
          </>
        )}
        <OxRecoveryNotice clock={clock} />
      </section>
    </>
  );
}
