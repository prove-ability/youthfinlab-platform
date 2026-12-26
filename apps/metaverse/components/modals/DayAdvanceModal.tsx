"use client";

import { useState } from "react";
import { respondToFlashSale, type TownStateDto } from "@/actions/game";
import {
  formatWon,
  type DayAdvanceResult,
  type FlashSaleOffer,
} from "@repo/utils/metaverse";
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
      title={
        dayAdvance
          ? `🌅 Day ${dayAdvance.newVirtualDay}이 밝았어요!`
          : "⚡ 반짝 한정 세일 알림!"
      }
      subtitle={
        dayAdvance
          ? "퀴즈 1라운드(3문항) 완료! 이자와 마을 소식을 확인해 보세요."
          : "충동구매 유혹! 지금 살지, 예산을 지킬지 결정해 보세요."
      }
      icon={dayAdvance ? "🌅" : "⚡"}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {dayAdvance && (
          <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
            <p className="text-xs font-bold text-emerald-800">🏦 유스핀 은행 이자 정산</p>
            {dayAdvance.interestEarned > 0 ? (
              <p className="mt-1 text-base font-extrabold text-emerald-950">
                +{formatWon(dayAdvance.interestEarned)} 이자가 통장에 입금되었어요!
                <span className="ml-1.5 text-xs font-semibold text-emerald-700">
                  (금리 {Math.round(dayAdvance.interestRateApplied * 100)}%)
                </span>
              </p>
            ) : (
              <p className="mt-1 text-sm text-emerald-900">
                저축 잔액이 아직 없어서 이자가 붙지 않았어요. 유스핀 은행에 저축해 보세요!
              </p>
            )}
          </div>
        )}

        {dayAdvance?.unexpectedEvent && (
          <div
            className={`rounded-2xl p-4 ring-1 ${
              dayAdvance.unexpectedEvent.protectedByInsurance
                ? "bg-sky-50 ring-sky-200"
                : "bg-rose-50 ring-rose-200"
            }`}
          >
            <div className="flex items-center gap-2 text-base font-extrabold">
              <span>{dayAdvance.unexpectedEvent.emoji}</span>
              <span>{dayAdvance.unexpectedEvent.title}</span>
            </div>
            <p className="mt-1 text-sm text-slate-700">
              {dayAdvance.unexpectedEvent.description}
            </p>
            {dayAdvance.unexpectedEvent.protectedByInsurance ? (
              <p className="mt-2 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white">
                🛡️ 생활 보험권 발동! {formatWon(dayAdvance.unexpectedEvent.cost)} 지출을 완벽히 방어했어요!
              </p>
            ) : (
              <p className="mt-2 text-xs font-bold text-rose-700">
                💸 비상금에서 {formatWon(dayAdvance.unexpectedEvent.cost)}이 지출되었어요. (생활 보험권을 준비해 두면 방어할 수 있어요!)
              </p>
            )}
            <p className="mt-2 text-xs text-slate-600">
              💡 {dayAdvance.unexpectedEvent.lesson}
            </p>
          </div>
        )}

        {flashSale && (
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/80 p-4">
            <p className="text-xs font-extrabold text-rose-600">
              🔥 {flashSale.headline}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-3xl">{flashSale.emoji}</span>
                <div>
                  <p className="font-bold text-slate-900">{flashSale.itemName}</p>
                  <p className="text-xs text-slate-500">
                    <span className="line-through">
                      {formatWon(flashSale.originalPrice)}
                    </span>{" "}
                    →{" "}
                    <strong className="text-rose-600">
                      {formatWon(flashSale.salePrice)}
                    </strong>
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleFlashDecision("resist")}
                className="rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                🛡️ 유혹 참고 예산 지키기
              </button>
              <button
                type="button"
                disabled={busy || cash < flashSale.salePrice}
                onClick={() => handleFlashDecision("buy")}
                className="rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-45"
              >
                {cash < flashSale.salePrice
                  ? "현금 부족"
                  : `🛍️ ${formatWon(flashSale.salePrice)}에 구매`}
              </button>
            </div>
          </div>
        )}

        {!flashSale && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800"
            >
              확인하고 타운 계속 탐험하기
            </button>
          </div>
        )}
      </div>
    </DialogModal>
  );
}
