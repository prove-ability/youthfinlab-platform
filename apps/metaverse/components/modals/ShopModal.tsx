"use client";

import { useEffect, useState } from "react";
import { buyShopItem, type TownStateDto } from "@/actions/game";
import { formatWon, getItemsByKind, type ItemDef, type ItemKind } from "@repo/utils/metaverse";
import { Store, ArrowRight } from "lucide-react";
import styles from "./Activity.module.css";
import { DialogModal } from "@/components/ui/DialogModal";
import { Avatar3DSnapshot } from "@/components/metaverse/Avatar3DSnapshot";
import { playSoundEffect } from "@/lib/sound-fx";

interface ShopModalProps {
  open: boolean;
  sfxEnabled?: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto) => void;
  onOpenWardrobe?: () => void;
}

const TABS: Array<{ id: ItemKind; label: string; tag: string; desc: string }> = [
  {
    id: "asset_tool",
    label: "경제 도구",
    tag: "자산",
    desc: "이자율 증가, 돌발 지출 방어(보험), 힌트 등 미래를 돕는 현명한 투자",
  },
  {
    id: "want_furniture",
    label: "마이룸 가구",
    tag: "꾸미기",
    desc: "마이룸 인테리어 가구를 살 때 필요한 예산과 저축 목표를 비교해 보세요.",
  },
];

export function ShopModal({
  open,
  sfxEnabled = true,
  onClose,
  state,
  onStateUpdated,
  onOpenWardrobe,
}: ShopModalProps) {
  const [activeTab, setActiveTab] = useState<ItemKind>("asset_tool");
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setFeedback(null);
    }
  }, [open]);

  const items = getItemsByKind(activeTab);
  const activeMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0]!;
  const ownedQtyMap = new Map(state.ownedItems.map((i) => [i.itemId, i.quantity]));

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
      title={state.program?.audience === "adult" ? "라이프스타일 숍" : "핀플레이 매점 · 상점"}
      subtitle={`보유 현금 ${formatWon(state.cash)}`}
      icon={<Store size={20} />}
      maxWidthClass="max-w-3xl"
    >
      <div className={styles.stack}>
        <div className={styles.switches} role="group" aria-label="상점 분류">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              aria-pressed={activeTab === t.id}
            >
              [{t.tag}] {t.label}
            </button>
          ))}
        </div>
        <div className={styles.row}>
          <p className={styles.hint}>{activeMeta.desc}</p>
          {onOpenWardrobe && (
            <button type="button" onClick={onOpenWardrobe} className={styles.textButton}>
              <Avatar3DSnapshot color={state.avatarColor} equipped={state.equipped} size={32} />
              아바타 꾸미기는 100% 무료 <ArrowRight aria-hidden="true" size={16} />
            </button>
          )}
        </div>
        {feedback && (
          <div role="status" className={feedback.type === "ok" ? styles.notice : styles.error}>
            {feedback.text}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => {
            const qty = ownedQtyMap.get(item.id) ?? 0;
            const alreadyOwnedPermanent = !item.consumable && qty > 0;
            const canAfford = state.cash >= item.price;
            return (
              <div key={item.id} className={styles.product}>
                <div className={styles.row}>
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden="true" className={styles.tile}>
                      {item.emoji}
                    </span>
                    <div>
                      <h3 className={styles.label}>{item.name}</h3>
                      <p className={styles.hint}>
                        {item.kind === "asset_tool"
                          ? item.consumable
                            ? "경제 자산 · 소모성"
                            : "경제 자산 · 영구"
                          : item.kind === "want_cosmetic"
                            ? "스타일 꾸미기"
                            : "마이룸 꾸미기"}
                      </p>
                    </div>
                  </div>
                  <strong>{formatWon(item.price)}</strong>
                </div>
                <div className="mb-auto space-y-1">
                  <p>{item.description}</p>
                  <p className={styles.hint}>{item.educationNote}</p>
                </div>

                <div className={styles.row}>
                  <span className={styles.hint}>{qty > 0 ? `보유 중 (${qty}개)` : "미보유"}</span>
                  <button
                    type="button"
                    disabled={alreadyOwnedPermanent || !canAfford || buyingId === item.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleBuy(item);
                    }}
                    className={styles.primary}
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
