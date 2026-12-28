"use client";

import { useEffect, useState } from "react";
import { saveAvatarAndRoom, type TownStateDto } from "@/actions/game";
import {
  getItemById,
  METAVERSE_ITEMS,
  type RoomPlacement,
} from "@repo/utils/metaverse";
import { DialogModal } from "@/components/ui/DialogModal";
import { Avatar3DSnapshot } from "@/components/metaverse/Avatar3DSnapshot";

interface MyRoomModalProps {
  open: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto) => void;
  onOpenReport: () => void;
  onOpenWardrobe?: () => void;
}

const AVATAR_COLORS = [
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#ef4444",
];

export function MyRoomModal({
  open,
  onClose,
  state,
  onStateUpdated,
  onOpenReport,
  onOpenWardrobe,
}: MyRoomModalProps) {
  const [avatarColor, setAvatarColor] = useState(state.avatarColor);
  const [roomLayout, setRoomLayout] = useState<RoomPlacement[]>(state.roomLayout);
  const [selectedFurniture, setSelectedFurniture] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAvatarColor(state.avatarColor);
      setRoomLayout(state.roomLayout);
      setMsg(null);
    }
  }, [open, state.avatarColor, state.roomLayout]);

  const ownedSet = new Set(
    state.ownedItems.filter((i) => i.quantity > 0).map((i) => i.itemId),
  );
  const ownedFurniture = METAVERSE_ITEMS.filter(
    (i) => i.kind === "want_furniture" && ownedSet.has(i.id),
  );

  const placementByCell = new Map<string, RoomPlacement>();
  for (const p of roomLayout) {
    placementByCell.set(`${p.col},${p.row}`, p);
  }

  const handleCellClick = (col: number, row: number) => {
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
  };

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await saveAvatarAndRoom({
        avatarColor,
        equipped: state.equipped,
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
      title={state.program?.audience === "adult" ? "1F 마이룸" : "1F 동아리실 · 마이룸"}
      subtitle="마이룸 인테리어 가구를 배치하고 금융 리포트를 확인해 보세요."
      icon="🏠"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {/* 아바타 섹션 */}
        <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 sm:grid-cols-[140px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl bg-emerald-50/70 p-3">
            <Avatar3DSnapshot color={avatarColor} equipped={state.equipped} size={96} />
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

          <div className="flex flex-col justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                무료 아바타 스타일 스튜디오
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                6종 헤어·교복 블레이저·바시티 점퍼·베레모·토끼 귀·반려 펫까지 모든 아바타 스타일을 무료로 꾸밀 수 있어요.
              </p>
            </div>
            {onOpenWardrobe && (
              <div>
                <button
                  type="button"
                  onClick={onOpenWardrobe}
                  className="rounded-xl bg-[#1C8254] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#156A45]"
                >
                  캐릭터 스타일 꾸미기 열기 (무료)
                </button>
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
            📊 내 금융 리포트 보기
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
