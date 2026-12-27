"use client";

import { useEffect, useState } from "react";
import { buyShopItem, type TownStateDto } from "@/actions/game";
import {
  formatWon,
  getItemsByKind,
  type ItemDef,
  type ItemKind,
} from "@repo/utils/metaverse";
import { DialogModal } from "@/components/ui/DialogModal";
import { AvatarPreview } from "@/components/metaverse/AvatarPreview";
import { playSoundEffect } from "@/lib/sound-fx";

interface ShopModalProps {
  open: boolean;
  sfxEnabled?: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto) => void;
}

const TABS: Array<{ id: ItemKind; label: string; tag: string; desc: string }> = [
  {
    id: "asset_tool",
    label: "경제 도구",
    tag: "자산",
    desc: "이자율 증가, 돌발 지출 방어(보험), 힌트 등 미래를 돕는 현명한 투자",
  },
  {
    id: "want_cosmetic",
    label: "아바타 스타일",
    tag: "꾸미기",
    desc: "나만의 개성을 뽐내는 코스튬 (예산과 저축 목표를 먼저 확인해 보세요!)",
  },
  {
    id: "want_furniture",
    label: "마이룸 가구",
    tag: "꾸미기",
    desc: "마이룸을 멋지게 꾸미는 인테리어 가구 (목표 저축으로 도전해 보세요!)",
  },
];

export function ShopModal({
  open,
  sfxEnabled = true,
  onClose,
  state,
  onStateUpdated,
}: ShopModalProps) {
  const [activeTab, setActiveTab] = useState<ItemKind>("asset_tool");
  const [previewItem, setPreviewItem] = useState<ItemDef | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (open) {
      setFeedback(null);
      setPreviewItem(null);
    }
  }, [open]);

  const items = getItemsByKind(activeTab);
  const activeMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0]!;
  const ownedQtyMap = new Map(
    state.ownedItems.map((i) => [i.itemId, i.quantity]),
  );

  const previewEquipped = previewItem?.slot
    ? { ...state.equipped, [previewItem.slot]: previewItem.id }
    : state.equipped;

  const handleBuy = async (item: ItemDef) => {
    setBuyingId(item.id);
    setFeedback(null);
    try {
      const res = await buyShopItem(item.id);
      if (!res.success) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      onStateUpdated(res.state);
      playSoundEffect("shop_purchase", sfxEnabled);
      setFeedback({
        type: "ok",
        text: `${item.emoji} ${item.name} 구매 완료! (${item.educationNote})`,
      });
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="유스핀 타운 상점"
      subtitle={`보유 현금: ${formatWon(state.cash)} · 구매 전 '꾸미기 소비'와 '경제 자산'을 비교해 보세요!`}
      icon="🛍️"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setPreviewItem(null);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeTab === t.id
                    ? t.id === "asset_tool"
                      ? "bg-violet-600 text-white"
                      : "bg-amber-500 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                [{t.tag}] {t.label}
              </button>
            ))}
          </div>

          {activeTab === "want_cosmetic" && (
            <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50/70 px-3 py-1.5 ring-1 ring-emerald-200/80">
              <AvatarPreview
                color={state.avatarColor}
                equipped={previewEquipped}
                size={56}
              />
              <span className="text-xs font-semibold text-slate-700">
                {previewItem ? `${previewItem.name} 착용 미리보기` : "아이템을 눌러 미리보기"}
              </span>
            </div>
          )}
        </div>

        <p className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
          💡 {activeMeta.desc}
        </p>

        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => {
            const qty = ownedQtyMap.get(item.id) ?? 0;
            const alreadyOwnedPermanent = !item.consumable && qty > 0;
            const canAfford = state.cash >= item.price;

            const isPreviewed = previewItem?.id === item.id;

            return (
              <div
                key={item.id}
                onMouseEnter={() =>
                  item.slot ? setPreviewItem(item) : undefined
                }
                onClick={() =>
                  item.slot ? setPreviewItem(item) : undefined
                }
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${
                  item.slot ? "cursor-pointer" : ""
                } ${
                  isPreviewed
                    ? "border-emerald-400 ring-2 ring-emerald-200/80"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-2xl">
                        {item.emoji}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.name}
                        </h3>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.kind === "asset_tool"
                              ? "bg-violet-100 text-violet-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.kind === "asset_tool"
                            ? item.consumable
                              ? "경제 자산 · 소모성"
                              : "경제 자산 · 영구"
                            : item.kind === "want_cosmetic"
                              ? "스타일 꾸미기"
                              : "마이룸 꾸미기"}
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-slate-900">
                      {formatWon(item.price)}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                  <p className="mt-1.5 text-[11px] text-emerald-700">
                    ✨ {item.educationNote}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    {qty > 0 ? `보유 중 (${qty}개)` : "미보유"}
                  </span>
                  <button
                    type="button"
                    disabled={
                      alreadyOwnedPermanent || !canAfford || buyingId === item.id
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleBuy(item);
                    }}
                    className={`rounded-xl px-4 py-1.5 text-xs font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      item.kind === "asset_tool"
                        ? "bg-violet-600 hover:bg-violet-700"
                        : "bg-amber-500 hover:bg-amber-600"
                    }`}
                  >
                    {alreadyOwnedPermanent
                      ? "보유 완료"
                      : buyingId === item.id
                        ? "구매 중..."
                        : !canAfford
                          ? "현금 부족"
                          : "구매하기"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DialogModal>
  );
}
