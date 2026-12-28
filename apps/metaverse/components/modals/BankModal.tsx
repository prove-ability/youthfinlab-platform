"use client";

import { useEffect, useState } from "react";
import {
  bankTransfer,
  updateSavingsGoal,
  type TownStateDto,
} from "@/actions/game";
import {
  calculateDailyInterest,
  formatWon,
  GOLDEN_PIGGYBANK_ITEM_ID,
  GRADE_TRACK_META,
  MAX_SAVINGS_GOAL,
} from "@repo/utils/metaverse";
import { DialogModal } from "@/components/ui/DialogModal";
import { playSoundEffect } from "@/lib/sound-fx";

interface BankModalProps {
  open: boolean;
  sfxEnabled?: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto) => void;
}

export function BankModal({
  open,
  sfxEnabled = true,
  onClose,
  state,
  onStateUpdated,
}: BankModalProps) {
  const [tab, setTab] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("50000");
  const [goalLabel, setGoalLabel] = useState(state.savingsGoalLabel);
  const [goalAmount, setGoalAmount] = useState(String(state.savingsGoalAmount));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (open) {
      setGoalLabel(state.savingsGoalLabel);
      setGoalAmount(String(state.savingsGoalAmount));
      setMessage(null);
    }
  }, [open, state.savingsGoalLabel, state.savingsGoalAmount]);

  const trackMeta = GRADE_TRACK_META[state.gradeTrack];
  const hasPiggy = state.ownedItems.some(
    (i) => i.itemId === GOLDEN_PIGGYBANK_ITEM_ID && i.quantity > 0,
  );
  const nextInterest = calculateDailyInterest({
    gradeTrack: state.gradeTrack,
    savings: state.savings,
    principalDeposited: state.principalDeposited,
    hasGoldenPiggyBank: hasPiggy,
  });

  const goalPct =
    state.savingsGoalAmount > 0
      ? Math.min(
          100,
          Math.round((state.savings / state.savingsGoalAmount) * 100),
        )
      : 0;

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await bankTransfer({
        action: tab,
        amount: Number(amount),
      });
      if (!res.success) {
        setMessage({ type: "err", text: res.error });
        return;
      }
      onStateUpdated(res.state);
      playSoundEffect("coin_deposit", sfxEnabled);
      setMessage({
        type: "ok",
        text:
          tab === "deposit"
            ? `${formatWon(Number(amount))} 저축 완료! 다음 날 이자가 늘어나요.`
            : `${formatWon(Number(amount))} 출금 완료!`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGoalSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await updateSavingsGoal({
        label: goalLabel,
        amount: Number(goalAmount),
      });
      if (!res.success) {
        setMessage({ type: "err", text: res.error });
        return;
      }
      onStateUpdated(res.state);
      playSoundEffect("coin_deposit", sfxEnabled);
      setMessage({ type: "ok", text: "목표 저축이 저장되었습니다!" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="핀플레이 중앙은행"
      subtitle={`현재 적용 금리: ${Math.round(state.interestRate * 100)}% (${trackMeta.interestType === "simple" ? "단리" : "복리"}${hasPiggy ? " + 황금저금통 보너스" : ""})`}
      icon="🏦"
    >
      <div className="space-y-5">
        {/* 요약 카드 */}
        <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200/80 sm:block sm:py-3">
            <p className="text-xs text-amber-800">보유 현금</p>
            <p className="text-lg font-extrabold text-amber-950 sm:mt-1">
              {formatWon(state.cash)}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200/80 sm:block sm:py-3">
            <p className="text-xs text-emerald-800">은행 저축액</p>
            <p className="text-lg font-extrabold text-emerald-950 sm:mt-1">
              {formatWon(state.savings)}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-teal-50 px-3 py-2 ring-1 ring-teal-200/80 sm:block sm:py-3">
            <p className="text-xs text-teal-800">다음 날 예상 이자</p>
            <p className="text-lg font-extrabold text-teal-900 sm:mt-1">
              +{formatWon(nextInterest.interestEarned)}
            </p>
          </div>
        </div>

        {/* 입출금 폼 */}
        <div className="rounded-2xl border border-slate-200 p-4">
          <div className="mb-3 flex gap-2">
            <button
              type="button"
              onClick={() => setTab("deposit")}
              className={`flex-1 rounded-xl py-2 text-sm font-bold ${
                tab === "deposit"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              저축 입금
            </button>
            <button
              type="button"
              onClick={() => setTab("withdraw")}
              className={`flex-1 rounded-xl py-2 text-sm font-bold ${
                tab === "withdraw"
                  ? "bg-sky-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              저축 출금
            </button>
          </div>

          <form onSubmit={handleTransfer} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[10_000, 50_000, 100_000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmount(String(v))}
                  className="rounded-lg border px-2.5 py-1 text-xs font-semibold hover:bg-slate-100"
                >
                  {formatWon(v)}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setAmount(String(tab === "deposit" ? state.cash : state.savings))
                }
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                전액
              </button>
            </div>

            <div className="grid gap-2 sm:flex">
              <input
                type="number"
                aria-label={tab === "deposit" ? "입금 금액(원)" : "출금 금액(원)"}
                min={1000}
                step={1000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-semibold sm:text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {tab === "deposit" ? "입금하기" : "출금하기"}
              </button>
            </div>
          </form>

          {message && (
            <p
              className={`mt-2.5 text-xs font-semibold ${
                message.type === "ok" ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {message.text}
            </p>
          )}
        </div>

        {/* 목표 저축 */}
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between text-sm font-bold">
            <span>🎯 목표 저축: {state.savingsGoalLabel}</span>
            <span className="text-emerald-700">{goalPct}% 달성</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {formatWon(state.savings)} / {formatWon(state.savingsGoalAmount)}
          </p>

          <form onSubmit={handleGoalSave} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={goalLabel}
              onChange={(e) => setGoalLabel(e.target.value)}
              aria-label="저축 목표 이름"
              placeholder={state.program?.audience === "adult" ? "목표 이름 (예: 이사 비용)" : "목표 이름 (예: 게이밍 의자)"}
              className="min-w-0 rounded-lg border bg-white px-3 py-1.5 text-base sm:text-xs"
            />
            <input
              type="number"
              aria-label="저축 목표 금액(원)"
              max={MAX_SAVINGS_GOAL}
              min={10000}
              step={10000}
              value={goalAmount}
              onChange={(e) => setGoalAmount(e.target.value)}
              className="min-w-0 rounded-lg border bg-white px-3 py-1.5 text-base sm:text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold hover:bg-slate-100"
            >
              목표 변경
            </button>
          </form>
        </div>

        <p className="text-xs text-slate-500">
          💡 <strong>이자 정산 안내:</strong> 퀴즈 3문항을 풀 때마다 가상 하루(Day)가 지나며 은행 이자가 자동으로 쌓입니다.
        </p>
      </div>
    </DialogModal>
  );
}
