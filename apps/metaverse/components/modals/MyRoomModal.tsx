"use client";

import { useEffect, useState } from "react";
import { saveAvatarAndRoom, type TownStateDto } from "@/actions/game";
import { getItemById, METAVERSE_ITEMS, type RoomPlacement } from "@repo/utils/metaverse";
import { House, ChartNoAxesCombined } from "lucide-react";
import styles from "./Activity.module.css";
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

const AVATAR_COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ec4899", "#ef4444"];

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

  const ownedSet = new Set(state.ownedItems.filter((i) => i.quantity > 0).map((i) => i.itemId));
  const ownedFurniture = METAVERSE_ITEMS.filter((i) => i.kind === "want_furniture" && ownedSet.has(i.id));

  const placementByCell = new Map<string, RoomPlacement>();
  for (const p of roomLayout) {
    placementByCell.set(`${p.col},${p.row}`, p);
  }

  const handleCellClick = (col: number, row: number) => {
    const cellKey = `${col},${row}`;
    if (placementByCell.has(cellKey)) {
      setRoomLayout((prev) => prev.filter((p) => !(p.col === col && p.row === row)));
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
      subtitle="마이룸에 가구를 배치하고 금융 리포트를 확인해 보세요."
      icon={<House size={20} />}
      maxWidthClass="max-w-3xl"
    >
      <div className={styles.stack}>
        <div className={styles.profile}>
          <div className={styles.preview}>
            <Avatar3DSnapshot color={avatarColor} equipped={state.equipped} size={106} />
          </div>
          <div>
            <h2 className={styles.label}>무료 아바타 스타일 스튜디오</h2>
            <p className={styles.hint}>머리 모양부터 의상, 반려동물까지 원하는 대로 꾸며 보세요.</p>
            <div className={styles.colors} role="group" aria-label="아바타 색상">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`색상 ${c}`}
                  aria-pressed={avatarColor === c}
                  onClick={() => setAvatarColor(c)}
                >
                  <span style={{ backgroundColor: c }} />
                </button>
              ))}
            </div>
            {onOpenWardrobe && (
              <button type="button" onClick={onOpenWardrobe} className={styles.secondary}>
                캐릭터 스타일 꾸미기 열기 (무료)
              </button>
            )}
          </div>
        </div>

        <div>
          <h2 className={styles.label}>마이룸 인테리어 (6×4 칸)</h2>
          <p className={styles.hint}>가구를 선택하고 원하는 칸을 누르세요. 다시 누르면 가구를 회수해요.</p>

          <div className="my-3 flex flex-wrap gap-2">
            {ownedFurniture.length === 0 ? (
              <p className={styles.hint}>보유한 가구가 없습니다. 상점의 마이룸 가구 탭에서 구매해 보세요.</p>
            ) : (
              ownedFurniture.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFurniture(f.id)}
                  aria-pressed={selectedFurniture === f.id}
                  className={styles.secondary}
                >
                  <span>{f.emoji}</span>
                  <span>{f.name}</span>
                </button>
              ))
            )}
          </div>

          <div className={styles.room}>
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
                  title={def ? `${def.name} (클릭해 치우기)` : "클릭해 가구 놓기"}
                  aria-label={`${row + 1}행 ${col + 1}열, ${def ? def.name + " 치우기" : "가구 놓기"}`}
                >
                  {def ? def.emoji : null}
                </button>
              );
            })}
          </div>
        </div>

        {msg && (
          <p role="status" className={styles.notice}>
            {msg}
          </p>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReport();
            }}
            className={styles.secondary}
          >
            <ChartNoAxesCombined size={17} aria-hidden="true" />내 금융 리포트 보기
          </button>
          <button type="button" disabled={saving} onClick={handleSave} className={styles.primary}>
            {saving ? "저장 중..." : "꾸미기 저장"}
          </button>
        </div>
      </div>
    </DialogModal>
  );
}
