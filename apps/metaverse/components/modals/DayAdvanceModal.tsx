"use client";

import { useState } from "react";
import { respondToFlashSale, type TownStateDto } from "@/actions/game";
import { formatWon, type DayAdvanceResult, type FlashSaleOffer } from "@repo/utils/metaverse";
import { Sunrise, Tag, Landmark, ShieldCheck } from "lucide-react";
import styles from "./Activity.module.css";
import { DialogModal } from "@/components/ui/DialogModal";

interface DayAdvanceModalProps {
  open: boolean;
  onClose: () => void;
  dayAdvance: DayAdvanceResult | null;
  flashSale: FlashSaleOffer | null;
  cash: number;
  onStateUpdated: (nextState: TownStateDto) => void;
}

export function DayAdvanceModal({
  open,
  onClose,
  dayAdvance,
  flashSale,
  cash,
  onStateUpdated,
}: DayAdvanceModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFlashDecision = async (decision: "buy" | "resist") => {
    setBusy(true);
    setError(null);
    try {
      const res = await respondToFlashSale(decision);
      if (!res.success) {
        setError(res.error);
        return;
      }
      onStateUpdated(res.state);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title={dayAdvance ? `Day ${dayAdvance.newVirtualDay}이 밝았어요!` : "반짝 한정 세일 알림!"}
      subtitle={
        dayAdvance
          ? "퀴즈 3문항을 풀었어요. 이자와 마을 소식을 확인해 보세요."
          : "지금 살지, 예산을 지킬지 결정해 보세요."
      }
      icon={dayAdvance ? <Sunrise size={20} /> : <Tag size={20} />}
      maxWidthClass="max-w-lg"
    >
      <div className={styles.stack}>
        {dayAdvance && (
          <div className={styles.notice}>
            <h2 className={styles.label}>
              <Landmark size={18} aria-hidden="true" />
              유스핀 은행 이자 정산
            </h2>
            {dayAdvance.interestEarned > 0 ? (
              <p className="mt-2">
                통장에 이자 <strong>{formatWon(dayAdvance.interestEarned)}</strong>이 입금되었어요.
                <span className="ml-1 text-sm">(금리 {Math.round(dayAdvance.interestRateApplied * 100)}%)</span>
              </p>
            ) : (
              <p className="mt-2">저축 잔액이 없어서 이자가 붙지 않았어요. 유스핀 은행에 저축해 보세요.</p>
            )}
          </div>
        )}

        {dayAdvance?.unexpectedEvent && (
          <div className="space-y-2">
            <h2 className={styles.label}>
              <span aria-hidden="true">{dayAdvance.unexpectedEvent.emoji}</span>
              {dayAdvance.unexpectedEvent.title}
            </h2>
            <p>{dayAdvance.unexpectedEvent.description}</p>
            {dayAdvance.unexpectedEvent.protectedByInsurance ? (
              <p className={styles.notice}>
                생활 보험권으로 {formatWon(dayAdvance.unexpectedEvent.cost)} 지출을 막았어요.
              </p>
            ) : (
              <p className={styles.error}>
                비상금에서 {formatWon(dayAdvance.unexpectedEvent.cost)}이 지출되었어요. 생활 보험권이 있으면
                지출을 막을 수 있어요.
              </p>
            )}
            <p className={styles.hint}>{dayAdvance.unexpectedEvent.lesson}</p>
          </div>
        )}

        {flashSale && (
          <div className="space-y-3">
            <div className={styles.panel}>
              <h2 className={styles.label}>{flashSale.headline}</h2>
              <div className="mt-3 flex items-center gap-3">
                <span className="text-3xl" aria-hidden="true">
                  {flashSale.emoji}
                </span>
                <div>
                  <strong>{flashSale.itemName}</strong>
                  <p>
                    <del className={styles.hint}>{formatWon(flashSale.originalPrice)}</del>
                    {" → "}
                    <strong className={styles.gain}>{formatWon(flashSale.salePrice)}</strong>
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}

            <div className={styles.actions}>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleFlashDecision("resist")}
                className={styles.primary}
              >
                <ShieldCheck size={17} aria-hidden="true" />
                유혹 참고 예산 지키기
              </button>
              <button
                type="button"
                disabled={busy || cash < flashSale.salePrice}
                onClick={() => handleFlashDecision("buy")}
                className={styles.secondary}
              >
                {cash < flashSale.salePrice ? "현금 부족" : `${formatWon(flashSale.salePrice)}에 구매`}
              </button>
            </div>
          </div>
        )}
        {!flashSale && (
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={styles.primary}>
              확인하고 타운 계속 탐험하기
            </button>
          </div>
        )}
      </div>
    </DialogModal>
  );
}
