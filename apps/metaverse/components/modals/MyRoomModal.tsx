"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { saveAvatarAndRoom, type TownStateDto } from "@/actions/game";
import {
  getItemById,
  METAVERSE_ITEMS,
  type CosmeticSlot,
  type EquippedCosmetics,
  type RoomPlacement,
} from "@repo/utils/metaverse";
import { DialogModal } from "@/components/ui/DialogModal";
import { AvatarPreview } from "@/components/metaverse/AvatarPreview";

interface MyRoomModalProps {
  open: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto) => void;
  onOpenReport: () => void;
}

const AVATAR_COLORS = [
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#ef4444",
];

const SLOT_LABELS: Record<CosmeticSlot, string> = {
  hat: "모자",
  eyewear: "안경",
  outfit: "의상",
  pet: "펫",
};

export function MyRoomModal({
  open,
  onClose,
  state,
  onStateUpdated,
  onOpenReport,
}: MyRoomModalProps) {
  const [avatarColor, setAvatarColor] = useState(state.avatarColor);
  const [equipped, setEquipped] = useState<EquippedCosmetics>(state.equipped);
  const [roomLayout, setRoomLayout] = useState<RoomPlacement[]>(state.roomLayout);
  const [selectedFurniture, setSelectedFurniture] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAvatarColor(state.avatarColor);
      setEquipped(state.equipped);
      setRoomLayout(state.roomLayout);
      setMsg(null);
    }
  }, [open, state.avatarColor, state.equipped, state.roomLayout]);

  const { ownedCosmetics, ownedFurniture } = useMemo(() => {
    const ownedSet = new Set(
      state.ownedItems.filter((i) => i.quantity > 0).map((i) => i.itemId),
    );
    return {
      ownedCosmetics: METAVERSE_ITEMS.filter(
        (i) => i.kind === "want_cosmetic" && ownedSet.has(i.id),
      ),
      ownedFurniture: METAVERSE_ITEMS.filter(
        (i) => i.kind === "want_furniture" && ownedSet.has(i.id),
      ),
    };
  }, [state.ownedItems]);

  const placementByCell = useMemo(() => {
    const map = new Map<string, RoomPlacement>();
    for (const p of roomLayout) {
      map.set(`${p.col},${p.row}`, p);
    }
    return map;
  }, [roomLayout]);

  const toggleEquip = useCallback((slot: CosmeticSlot, itemId: string) => {
    setEquipped((prev) => ({
      ...prev,
      [slot]: prev[slot] === itemId ? undefined : itemId,
    }));
  }, []);

  const handleCellClick = useCallback(
    (col: number, row: number) => {
      const cellKey = `${col},${row}`;
      if (placementByCell.has(cellKey)) {
        setRoomLayout((prev) =>
          prev.filter((p) => !(p.col === col && p.row === row)),
        );
        return;
      }
      if (!selectedFurniture) return;
      setRoomLayout((prev) => [
        ...prev.filter((p) => p.itemId !== selectedFurniture),
        { itemId: selectedFurniture, col, row },
      ]);
    },
    [placementByCell, selectedFurniture],
  );

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await saveAvatarAndRoom({
        avatarColor,
        equipped,
        roomLayout,
      });
      if (!res.success) {
        setMsg(res.error);
        return;
      }
      onStateUpdated(res.state);
      setMsg("아바타와 마이룸 배치가 저장되었습니다!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="마이룸 & 아바타 옷장"
      subtitle="구매한 치장과 가구를 꾸미고 용돈 리포트를 확인해 보세요."
      icon="🏠"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {/* 아바타 섹션 */}
        <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 sm:grid-cols-[140px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl bg-emerald-50/70 p-3">
            <AvatarPreview color={avatarColor} equipped={equipped} size={96} />
            <div className="mt-2 flex gap-1.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`색상 ${c}`}
                  onClick={() => setAvatarColor(c)}
                  className={`h-5 w-5 rounded-full ring-offset-1 ${
                    avatarColor === c ? "ring-2 ring-slate-900" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-900">보유 치장 아이템</h2>
            {ownedCosmetics.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                아직 구매한 치장 아이템이 없어요. 타운 상점에서 마음에 드는 아이템을 구경해 보세요!
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {ownedCosmetics.map((item) => {
                  const active = item.slot && equipped[item.slot] === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => item.slot && toggleEquip(item.slot, item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{item.emoji}</span>
                      <span>{item.name}</span>
                      {item.slot && (
                        <span className="text-[10px] opacity-65">
                          ({SLOT_LABELS[item.slot]})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 마이룸 6x4 격자 */}
        <div className="rounded-2xl border border-slate-200 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              마이룸 인테리어 (6×4 칸)
            </h2>
            <span className="text-xs text-slate-500">
              아래 가구를 선택한 뒤 방 칸을 클릭해 배치(다시 클릭하면 회수)
            </span>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {ownedFurniture.length === 0 ? (
              <p className="text-xs text-slate-500">
                보유한 가구가 없습니다. 상점의 [마이룸 가구] 탭에서 구매해 보세요!
              </p>
            ) : (
              ownedFurniture.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFurniture(f.id)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    selectedFurniture === f.id
                      ? "border-pink-500 bg-pink-50 text-pink-800"
                      : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <span>{f.emoji}</span>
                  <span>{f.name}</span>
                </button>
              ))
            )}
          </div>

          <div className="grid grid-cols-6 gap-1.5 rounded-xl bg-amber-50/70 p-3 ring-1 ring-amber-200/70">
            {Array.from({ length: 24 }).map((_, idx) => {
              const col = idx % 6;
              const row = Math.floor(idx / 6);
              const placed = placementByCell.get(`${col},${row}`);
              const def = placed ? getItemById(placed.itemId) : null;

              return (
                <button
                  key={`${col}-${row}`}
                  type="button"
                  onClick={() => handleCellClick(col, row)}
                  className={`flex h-12 items-center justify-center rounded-lg border text-xl transition-colors ${
                    def
                      ? "border-amber-300 bg-white shadow-sm hover:bg-rose-50"
                      : "border-dashed border-amber-200 bg-white/50 hover:bg-amber-100/70"
                  }`}
                  title={def ? `${def.name} (클릭해 치우기)` : "클릭해 가구 놓기"}
                >
                  {def ? def.emoji : ""}
                </button>
              );
            })}
          </div>
        </div>

        {msg && (
          <p className="text-xs font-semibold text-emerald-700">{msg}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReport();
            }}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            📊 내 용돈 리포트 보기
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? "저장 중..." : "꾸미기 저장"}
          </button>
        </div>
      </div>
    </DialogModal>
  );
}
