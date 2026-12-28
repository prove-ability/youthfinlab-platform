"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  createRandomFreeAvatarStyle,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import { Check, RotateCw, Shuffle, UserRound, Shirt, X, ZoomIn, ZoomOut } from "lucide-react";
import { Avatar3DViewer } from "@/components/metaverse/Avatar3DViewer";
import { AvatarAppearanceEditor } from "@/components/metaverse/AvatarAppearanceEditor";
import { AvatarEditorTabs, AvatarItemEditor } from "@/components/metaverse/AvatarItemEditor";
import "./AvatarWardrobeModal.css";

const tabs = [
  { id: "appearance", label: "외모", icon: UserRound },
  { id: "items", label: "의상 · 아이템", icon: Shirt },
] as const;

type Tab = (typeof tabs)[number]["id"];

interface AvatarWardrobeModalProps {
  open: boolean;
  nickname: string;
  initialColor: string;
  initialEquipped: EquippedCosmetics;
  saving?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onApply: (next: { avatarColor: string; equipped: EquippedCosmetics }) => Promise<void> | void;
}

export function AvatarWardrobeModal(props: AvatarWardrobeModalProps) {
  // Remount the draft only on opening. Background town updates must not undo an edit.
  return props.open ? <Wardrobe {...props} /> : null;
}

function Wardrobe({
  nickname,
  initialColor,
  initialEquipped,
  saving,
  errorMessage,
  onClose,
  onApply,
}: AvatarWardrobeModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const appearancePanel = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("appearance");
  const [closeUp, setCloseUp] = useState(false);
  const [avatarColor, setAvatarColor] = useState(initialColor);
  const [equipped, setEquipped] = useState(initialEquipped);

  // Close before React detaches the dialog so the browser can restore focus.
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  // When two rows collapse into one, a mobile browser can retain the old
  // scroll position. Keep the focused group and its legend together.
  useLayoutEffect(() => {
    const panel = appearancePanel.current!;
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const group = panel.querySelector(".fp-basis fieldset:focus-within");
      if (group && group.clientHeight <= panel.clientHeight) {
        group.scrollIntoView({ block: "nearest" });
      }
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  function randomize() {
    const next = createRandomFreeAvatarStyle(undefined, equipped.appearance?.age);
    setAvatarColor(next.avatarColor);
    setEquipped(next.equipped);
  }

  return (
    <dialog
      ref={dialog}
      aria-label="무료 3D 캐릭터 스타일 꾸미기"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      className="fp-wardrobe m-auto h-[min(94dvh,724px)] max-h-none w-[min(96vw,948px)] max-w-none overflow-hidden rounded-2xl bg-white p-0 text-[#1A1D23] shadow-2xl backdrop:bg-[#101f1b]/55 backdrop:backdrop-blur-xs"
    >
      <div className="fp-wardrobe-layout flex h-full flex-col">
        <div className="fp-wardrobe-heading flex shrink-0 items-center justify-between border-b border-[#e2e9e6] px-4 py-1.5 sm:px-6 sm:py-3">
          <div>
            <h2 className="text-[18px] font-bold tracking-tight">3D 캐릭터 스타일 꾸미기</h2>
            <p className="mt-0.5 hidden text-[12px] text-[#52655d] sm:block">
              원하는 외모와 의상을 자유롭게 조합해 보세요. 모든 아이템은 무료예요.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="스타일 꾸미기 닫기"
            disabled={saving}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#4B5563] hover:bg-[#f2f5f4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="fp-wardrobe-body flex min-h-0 flex-1 flex-col md:flex-row">
          <aside className="flex shrink-0 items-center justify-evenly gap-2 border-b border-[#E5E7EB] bg-[#f2f8f5] p-2 md:w-[36%] md:flex-col md:overflow-y-auto md:border-r md:border-b-0 md:p-5">
            <div className="fp-wardrobe-stage flex min-w-0 flex-col items-center gap-3">
              <div className="fp-wardrobe-preview flex w-[min(44vw,23dvh)] max-w-full items-center justify-center rounded-2xl bg-[radial-gradient(ellipse_at_center,#fffef0,#d5f2e7)] md:w-[min(292px,40dvh)]">
                <Avatar3DViewer
                  color={avatarColor}
                  equipped={equipped}
                  size={292}
                  closeUp={closeUp}
                />
              </div>
              <div className="fp-wardrobe-caption hidden text-center md:block">
                {nickname && <p className="break-all text-[18px] font-bold">{nickname}</p>}
                <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-[#52655d]">
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  드래그 회전 · 클릭 인사
                </p>
              </div>
            </div>
            <div className="fp-wardrobe-actions flex min-w-0 flex-col gap-2 md:w-full">
              <button
                type="button"
                onClick={() => setCloseUp(!closeUp)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold text-[#155d41] hover:bg-[#e1f2e9]"
              >
                {closeUp ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                {closeUp ? "전신 보기" : "얼굴 확대"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={randomize}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#d1dcd7] bg-white px-3 text-[13px] font-semibold hover:bg-[#F3FBF7]"
              >
                <Shuffle className="h-3.5 w-3.5" /> 랜덤 코디
              </button>
              {errorMessage && (
                <p role="alert" className="rounded-xl bg-[#FEF2F2] p-2 text-[12px] text-[#b91c1c]">
                  {errorMessage}
                </p>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => onApply({ avatarColor, equipped })}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#17784e] px-3 text-[13px] font-semibold text-white hover:bg-[#156A45] disabled:opacity-45"
              >
                <Check className="h-4 w-4" />
                {saving ? "적용 중..." : "스타일 적용하기"}
              </button>
            </div>
          </aside>

          <div inert={saving} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <AvatarEditorTabs
              label="스타일 편집"
              options={tabs}
              value={tab}
              onSelect={(next) => {
                setTab(next);
                if (next === "items") setCloseUp(false);
              }}
            />
            <div
              ref={appearancePanel}
              role="tabpanel"
              aria-label="외모"
              hidden={tab !== "appearance"}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5"
            >
              <AvatarAppearanceEditor equipped={equipped} onChange={setEquipped} />
            </div>
            {tab === "items" && (
              <div
                role="tabpanel"
                aria-label="의상 · 아이템"
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5"
              >
                <AvatarItemEditor
                  equipped={equipped}
                  onChange={setEquipped}
                  color={avatarColor}
                  onColorChange={setAvatarColor}
                  initialColor={initialColor}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
