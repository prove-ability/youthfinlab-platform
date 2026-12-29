"use client";

import { useEffect, useState } from "react";
import { bankTransfer, updateSavingsGoal, type TownStateDto } from "@/actions/game";
import {
  calculateDailyInterest,
  formatWon,
  GOLDEN_PIGGYBANK_ITEM_ID,
  GRADE_TRACK_META,
  MAX_SAVINGS_GOAL,
} from "@repo/utils/metaverse";
import { Landmark, Target } from "lucide-react";
import styles from "./Activity.module.css";
import { DialogModal } from "@/components/ui/DialogModal";
import { playSoundEffect } from "@/lib/sound-fx";

interface BankModalProps {
  open: boolean;
  sfxEnabled?: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto) => void;
}

export function BankModal({ open, sfxEnabled = true, onClose, state, onStateUpdated }: BankModalProps) {
  const [tab, setTab] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("50000");
  const [goalLabel, setGoalLabel] = useState(state.savingsGoalLabel);
  const [goalAmount, setGoalAmount] = useState(String(state.savingsGoalAmount));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setGoalLabel(state.savingsGoalLabel);
      setGoalAmount(String(state.savingsGoalAmount));
      setMessage(null);
    }
  }, [open, state.savingsGoalLabel, state.savingsGoalAmount]);

  const trackMeta = GRADE_TRACK_META[state.gradeTrack];
  const hasPiggy = state.ownedItems.some((i) => i.itemId === GOLDEN_PIGGYBANK_ITEM_ID && i.quantity > 0);
  const nextInterest = calculateDailyInterest({
    gradeTrack: state.gradeTrack,
    savings: state.savings,
    principalDeposited: state.principalDeposited,
    hasGoldenPiggyBank: hasPiggy,
  });

  const goalPct =
    state.savingsGoalAmount > 0
      ? Math.min(100, Math.round((state.savings / state.savingsGoalAmount) * 100))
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
      subtitle={`현재 적용 금리 ${Math.round(state.interestRate * 100)}% · ${trackMeta.interestType === "simple" ? "단리" : "복리"}${hasPiggy ? " + 황금저금통 보너스" : ""}`}
      icon={<Landmark size={20} />}
    >
      <div className={styles.stack}>
        <dl className={styles.balance}>
          <div>
            <dt>보유 현금</dt>
            <dd>{formatWon(state.cash)}</dd>
          </div>
          <div>
            <dt>은행 저축액</dt>
            <dd>{formatWon(state.savings)}</dd>
          </div>
          <div>
            <dt>다음 날 예상 이자</dt>
            <dd className={styles.gain}>+{formatWon(nextInterest.interestEarned)}</dd>
          </div>
        </dl>

        <div className={styles.switches} role="group" aria-label="거래 종류">
          <button type="button" onClick={() => setTab("deposit")} aria-pressed={tab === "deposit"}>
            저축 입금
          </button>
          <button type="button" onClick={() => setTab("withdraw")} aria-pressed={tab === "withdraw"}>
            저축 출금
          </button>
        </div>
        <form onSubmit={handleTransfer} className="space-y-3">
          <label className={styles.field}>
            {tab === "deposit" ? "입금 금액(원)" : "출금 금액(원)"}
            <input
              type="number"
              inputMode="numeric"
              min={1000}
              step={1000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>
          <div className={styles.amounts}>
            {[10_000, 50_000, 100_000].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(String(value))}
                className={styles.secondary}
              >
                {formatWon(value)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAmount(String(tab === "deposit" ? state.cash : state.savings))}
              className={styles.secondary}
            >
              전액
            </button>
            <button type="submit" disabled={busy} className={styles.primary}>
              {tab === "deposit" ? "입금하기" : "출금하기"}
            </button>
          </div>
        </form>
        {message && (
          <p role="status" className={message.type === "ok" ? styles.notice : styles.error}>
            {message.text}
          </p>
        )}

        <div className={styles.goal}>
          <div className={styles.row}>
            <h2 className={styles.label}>
              <Target size={18} aria-hidden="true" />
              목표 저축 · {state.savingsGoalLabel}
            </h2>
            <strong className={styles.gain}>{goalPct}% 달성</strong>
          </div>
          <div className={styles.track} aria-hidden="true">
            <div style={{ width: `${goalPct}%` }} />
          </div>
          <p className={styles.hint}>
            {formatWon(state.savings)} / {formatWon(state.savingsGoalAmount)}
          </p>

          <form onSubmit={handleGoalSave} className={styles.goalForm}>
            <label className={styles.field}>
              저축 목표 이름
              <input
                type="text"
                value={goalLabel}
                onChange={(e) => setGoalLabel(e.target.value)}
                placeholder={state.program?.audience === "adult" ? "이사 비용" : "게이밍 의자"}
              />
            </label>
            <label className={styles.field}>
              저축 목표 금액(원)
              <input
                type="number"
                inputMode="numeric"
                max={MAX_SAVINGS_GOAL}
                min={10000}
                step={10000}
                value={goalAmount}
                onChange={(e) => setGoalAmount(e.target.value)}
              />
            </label>
            <button type="submit" disabled={busy} className={styles.secondary}>
              목표 변경
            </button>
          </form>
        </div>
        <p className={styles.hint}>퀴즈 3문항을 풀 때마다 가상 하루가 지나고 은행 이자가 쌓여요.</p>
      </div>
    </DialogModal>
  );
}
