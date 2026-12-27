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
import { Check, Shuffle, Sparkles, X } from "lucide-react";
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
 * 100% 무료 아바타 꾸미기 스튜디오.
 * 스크롤 위치와 무관하게 좌측(모바일 상단) 아바타 실시간 미리보기가 항상 고정 노출됩니다.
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
      // 선택형 슬롯(모자/안경/펫)은 다시 클릭하면 해제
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="무료 아바타 스튜디오"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[min(88dvh,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0B1324] text-white shadow-[0_28px_90px_rgba(0,0,0,0.65)]">
        {/* 상단 헤더 (고정) */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#080F1E] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold tracking-tight text-white">
                아바타 스타일 스튜디오
              </h2>
              <p className="text-[11px] text-slate-400">
                모든 헤어·의상·액세서리·펫 무료 적용 · 실시간 미리보기
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="아바타 스튜디오 닫기"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2단 레이아웃: 좌측(모바일 상단) 미리보기 상시 고정 + 우측 독립 스크롤 */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* 상시 노출 고정 미리보기 스테이지 */}
          <aside className="flex shrink-0 flex-row items-center justify-between gap-4 border-b border-white/10 bg-gradient-to-b from-[#0E1A33] to-[#091224] p-4 md:w-[270px] md:flex-col md:justify-between md:border-r md:border-b-0 md:p-5">
            <div className="flex items-center gap-4 md:flex-col md:gap-3">
              <div className="relative flex items-center justify-center rounded-3xl border border-blue-400/20 bg-[radial-gradient(circle_at_50%_38%,rgba(59,130,246,0.28),rgba(15,23,42,0.55)_72%)] p-2.5 shadow-inner md:h-48 md:w-48">
                <AvatarPreview
                  color={avatarColor}
                  equipped={equipped}
                  size={156}
                  className="h-24 w-24 md:h-40 md:w-40"
                />
              </div>
              <div className="md:text-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  FREE UNLOCKED
                </span>
                <p className="mt-1 text-sm font-bold text-white">
                  {nickname || "유스핀 학생"}
                </p>
                <p className="text-[11px] text-slate-400">
                  캠퍼스 어디서나 즉시 변경
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 md:w-full">
              {errorMessage && (
                <p className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-300 ring-1 ring-rose-500/30">
                  {errorMessage}
                </p>
              )}
              <button
                type="button"
                onClick={handleRandomize}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                <Shuffle className="h-3.5 w-3.5" />
                랜덤 코디
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onApply({ avatarColor, equipped })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-900/40 hover:bg-blue-500 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {saving ? "적용 중..." : "이 스타일로 적용"}
              </button>
            </div>
          </aside>

          {/* 우측 카테고리 & 아이템 독립 스크롤 영역 */}
          <div className="flex min-h-0 flex-1 flex-col bg-[#0B1324]">
            {/* 카테고리 탭 (고정) */}
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 px-4 py-3">
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* 스크롤 영역 */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {/* 헤어 컬러 선택 (헤어 탭) */}
              {tab === "hair" && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="mb-2.5 text-xs font-semibold text-slate-300">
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
                          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                            selected
                              ? "border-blue-400 bg-blue-500/20 text-white"
                              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30"
                            style={{ backgroundColor: hc.hex }}
                          />
                          <span>{hc.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 포인트 테마 컬러 (의상 탭) */}
              {tab === "outfit" && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                  <p className="mb-2.5 text-xs font-semibold text-slate-300">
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
                          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                            selected
                              ? "border-blue-400 bg-blue-500/20 text-white"
                              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30"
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
                    className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all ${
                      !equipped[tab]
                        ? "border-blue-500 bg-blue-500/15 ring-1 ring-blue-400/50"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-white">착용 안 함</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        깔끔하게 기본 상태로 유지
                      </p>
                    </div>
                    {!equipped[tab] && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-white">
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
                      className={`group flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                        selected
                          ? "border-blue-500 bg-blue-500/15 ring-1 ring-blue-400/50"
                          : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0F1B33] ring-1 ring-white/10">
                        <AvatarPreview
                          color={avatarColor}
                          equipped={cardEquipped}
                          size={52}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-white">
                            {opt.name}
                          </span>
                          <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-200">
                            {opt.tag}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                          {opt.description}
                        </p>
                      </div>
                      {selected && (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500 text-white">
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
