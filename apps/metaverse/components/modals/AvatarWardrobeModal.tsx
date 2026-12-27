"use client";

import { useEffect, useState } from "react";
import {
  createRandomFreeAvatarStyle,
  FREE_AVATAR_ACCENT_COLORS,
  FREE_AVATAR_EYEWEAR,
  FREE_AVATAR_HATS,
  FREE_AVATAR_HAIR_STYLES,
  FREE_AVATAR_OUTFITS,
  FREE_AVATAR_PETS,
  FREE_HAIR_COLORS,
  type EquippedCosmetics,
  type FreeAvatarOption,
} from "@repo/utils/metaverse";
import { Check, RotateCw, Shuffle, X } from "lucide-react";
import { Avatar3DViewer } from "@/components/metaverse/Avatar3DViewer";
import { AvatarPreview } from "@/components/metaverse/AvatarPreview";

type WardrobeTab = "hair" | "outfit" | "hat" | "eyewear" | "pet";

const TABS: ReadonlyArray<{ id: WardrobeTab; label: string }> = [
  { id: "hair", label: "헤어" },
  { id: "outfit", label: "의상" },
  { id: "hat", label: "모자" },
  { id: "eyewear", label: "얼굴·안경" },
  { id: "pet", label: "반려 펫" },
];

const OPTIONS_BY_TAB: Record<WardrobeTab, readonly FreeAvatarOption[]> = {
  hair: FREE_AVATAR_HAIR_STYLES,
  outfit: FREE_AVATAR_OUTFITS,
  hat: FREE_AVATAR_HATS,
  eyewear: FREE_AVATAR_EYEWEAR,
  pet: FREE_AVATAR_PETS,
};

interface AvatarWardrobeModalProps {
  open: boolean;
  nickname: string;
  initialColor: string;
  initialEquipped: EquippedCosmetics;
  saving?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onApply: (next: {
    avatarColor: string;
    equipped: EquippedCosmetics;
  }) => Promise<void> | void;
}

/**
 * 100% 무료 3D 캐릭터 스타일 스튜디오 (www.youthfinlab.com 그린 브랜드 톤).
 * 스크롤 위치와 무관하게 좌측(모바일 상단) 3D 캐릭터 미리보기가 항상 고정 노출됩니다.
 */
export function AvatarWardrobeModal({
  open,
  nickname,
  initialColor,
  initialEquipped,
  saving = false,
  errorMessage = null,
  onClose,
  onApply,
}: AvatarWardrobeModalProps) {
  const [tab, setTab] = useState<WardrobeTab>("hair");
  const [avatarColor, setAvatarColor] = useState(initialColor);
  const [equipped, setEquipped] = useState<EquippedCosmetics>(initialEquipped);

  useEffect(() => {
    if (open) {
      setAvatarColor(initialColor);
      setEquipped(initialEquipped);
    }
  }, [open, initialColor, initialEquipped]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeHair = equipped.hair ?? "hair-bob";
  const activeHairColor = equipped.hairColor ?? "#3B2822";
  const activeOutfit = equipped.outfit ?? "outfit-uniform";

  const handleSelectOption = (opt: FreeAvatarOption) => {
    setEquipped((prev) => {
      if (opt.slot === "hair" || opt.slot === "outfit") {
        return { ...prev, [opt.slot]: opt.id };
      }
      return {
        ...prev,
        [opt.slot]: prev[opt.slot] === opt.id ? undefined : opt.id,
      };
    });
  };

  const handleRandomize = () => {
    const next = createRandomFreeAvatarStyle();
    setAvatarColor(next.avatarColor);
    setEquipped(next.equipped);
  };

  const options = OPTIONS_BY_TAB[tab];
  const isOptionalSlot = tab === "hat" || tab === "eyewear" || tab === "pet";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1D23]/60 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="무료 아바타 스타일 꾸미기"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[min(88dvh,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white text-[#1A1D23] shadow-2xl">
        {/* 상단 헤더 (고정) */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div>
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#1A1D23]">
              캐릭터 스타일 꾸미기
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6B7280]">
              모든 헤어 · 의상 · 액세서리 · 펫을 무료로 조합하고 3D로 확인하세요
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="스타일 꾸미기 닫기"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] hover:text-[#1A1D23]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2단 레이아웃: 좌측(모바일 상단) 3D 미리보기 상시 고정 + 우측 독립 스크롤 */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* 상시 노출 고정 3D 미리보기 스테이지 */}
          <aside className="flex shrink-0 flex-row items-center justify-between gap-4 border-b border-[#E5E7EB] bg-[#F3F5F4] p-4 md:w-[280px] md:flex-col md:justify-between md:border-r md:border-b-0 md:p-6">
            <div className="flex items-center gap-4 md:flex-col md:gap-3">
              <div className="flex items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-xs">
                <Avatar3DViewer
                  color={avatarColor}
                  equipped={equipped}
                  size={196}
                  className="h-28 w-28 md:h-[196px] md:w-[196px]"
                />
              </div>
              <div className="md:text-center">
                <p className="text-[15px] font-bold text-[#1A1D23]">
                  {nickname || "참여자"}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7280]">
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  드래그해 3D 회전 · 전체 무료
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 md:w-full">
              {errorMessage && (
                <p className="rounded-xl bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#DC2626]">
                  {errorMessage}
                </p>
              )}
              <button
                type="button"
                onClick={handleRandomize}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-4 text-[13px] font-semibold text-[#1A1D23] hover:bg-[#F3FBF7]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                랜덤 코디
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onApply({ avatarColor, equipped })}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#1C8254] px-4 text-[13px] font-semibold text-white hover:bg-[#156A45] disabled:opacity-45"
              >
                <Check className="h-4 w-4" />
                {saving ? "적용 중..." : "스타일 적용하기"}
              </button>
            </div>
          </aside>

          {/* 우측 카테고리 & 아이템 독립 스크롤 영역 */}
          <div className="flex min-h-0 flex-1 flex-col bg-white">
            {/* 카테고리 탭 (고정) */}
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-[#E5E7EB] px-5 py-3">
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`shrink-0 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                      active
                        ? "bg-[#1C8254] text-white"
                        : "bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] hover:text-[#1A1D23]"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* 스크롤 영역 */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              {/* 헤어 컬러 선택 */}
              {tab === "hair" && (
                <div className="rounded-xl bg-[#F9FAFB] p-4">
                  <p className="mb-2.5 text-[12px] font-semibold text-[#4B5563]">
                    헤어 컬러
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {FREE_HAIR_COLORS.map((hc) => {
                      const selected =
                        activeHairColor.toUpperCase() === hc.hex.toUpperCase();
                      return (
                        <button
                          key={hc.id}
                          type="button"
                          onClick={() =>
                            setEquipped((prev) => ({
                              ...prev,
                              hairColor: hc.hex,
                            }))
                          }
                          title={hc.name}
                          aria-label={`헤어 컬러 ${hc.name}`}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                            selected
                              ? "border-[#1C8254] bg-[#F3FBF7] text-[#156A45]"
                              : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: hc.hex }}
                          />
                          <span>{hc.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 포인트 컬러 */}
              {tab === "outfit" && (
                <div className="rounded-xl bg-[#F9FAFB] p-4">
                  <p className="mb-2.5 text-[12px] font-semibold text-[#4B5563]">
                    포인트 컬러 (넥타이 · 바시티 · 리본)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {FREE_AVATAR_ACCENT_COLORS.map((ac) => {
                      const selected =
                        avatarColor.toUpperCase() === ac.hex.toUpperCase();
                      return (
                        <button
                          key={ac.id}
                          type="button"
                          onClick={() => setAvatarColor(ac.hex)}
                          title={ac.name}
                          aria-label={`포인트 컬러 ${ac.name}`}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                            selected
                              ? "border-[#1C8254] bg-[#F3FBF7] text-[#156A45]"
                              : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: ac.hex }}
                          />
                          <span>{ac.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 아이템 카드 그리드 */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {isOptionalSlot && (
                  <button
                    type="button"
                    onClick={() =>
                      setEquipped((prev) => ({ ...prev, [tab]: undefined }))
                    }
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                      !equipped[tab]
                        ? "border-[#1C8254] bg-[#F3FBF7]"
                        : "border-[#E5E7EB] bg-white hover:border-[#1C8254]/40 hover:bg-[#F9FAFB]"
                    }`}
                  >
                    <div>
                      <p className="text-[14px] font-bold text-[#1A1D23]">
                        착용 안 함
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#6B7280]">
                        깔끔하게 기본 상태로 유지
                      </p>
                    </div>
                    {!equipped[tab] && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1C8254] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                )}

                {options.map((opt) => {
                  const selected =
                    opt.slot === "hair"
                      ? activeHair === opt.id
                      : opt.slot === "outfit"
                        ? activeOutfit === opt.id
                        : equipped[opt.slot] === opt.id;

                  const cardEquipped: EquippedCosmetics = {
                    ...equipped,
                    [opt.slot]: opt.id,
                  };

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(opt)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? "border-[#1C8254] bg-[#F3FBF7]"
                          : "border-[#E5E7EB] bg-white hover:border-[#1C8254]/40 hover:bg-[#F9FAFB]"
                      }`}
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F3F5F4]">
                        <AvatarPreview
                          color={avatarColor}
                          equipped={cardEquipped}
                          size={50}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[14px] font-bold text-[#1A1D23]">
                            {opt.name}
                          </span>
                          <span className="shrink-0 rounded-md bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                            {opt.tag}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-[#6B7280]">
                          {opt.description}
                        </p>
                      </div>
                      {selected && (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C8254] text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
