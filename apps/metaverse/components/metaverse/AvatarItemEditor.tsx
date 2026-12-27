"use client";

import { useState } from "react";
import {
  Check,
  Crown,
  Glasses,
  PawPrint,
  RotateCcw,
  Shirt,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  AVATAR_COSTUMES,
  customizeAvatar,
  DEFAULT_AVATAR_CHARACTER_ID,
  FREE_AVATAR_ACCENT_COLORS,
  FREE_AVATAR_EYEWEAR,
  FREE_AVATAR_HATS,
  FREE_AVATAR_PETS,
  resolveAvatarAppearance,
  resolveAvatarCharacterId,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import { Avatar3DSnapshot } from "./Avatar3DSnapshot";
import { AvatarPalette } from "./AvatarAppearanceEditor";
import "./AvatarItemEditor.css";

const categories = [
  { id: "costume", label: "의상", icon: Shirt },
  { id: "hat", label: "모자", icon: Crown },
  { id: "eyewear", label: "안경", icon: Glasses },
  { id: "pet", label: "펫", icon: PawPrint },
] as const;

type Slot = (typeof categories)[number]["id"];

const catalog = {
  costume: AVATAR_COSTUMES,
  hat: FREE_AVATAR_HATS,
  eyewear: FREE_AVATAR_EYEWEAR,
  pet: FREE_AVATAR_PETS,
};

// The 2D fallback needs short hair clear of the clothes. Stable looks also
// let an in-progress snapshot finish while other items are being selected.
const mannequins = new Map<string, EquippedCosmetics>(
  AVATAR_COSTUMES.map(({ id }) => [
    id,
    { character: DEFAULT_AVATAR_CHARACTER_ID, appearance: { costume: id } },
  ]),
);

export function AvatarEditorTabs<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: readonly { id: T; label: string; icon?: LucideIcon }[];
  value: T;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="fp-editor-tabs" role="tablist" aria-label={label}>
      {options.map(({ id, label, icon: Icon }, i) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={value === id}
          tabIndex={value === id ? 0 : -1}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => {
            const count = options.length;
            const next = {
              ArrowLeft: (i + count - 1) % count,
              ArrowRight: (i + 1) % count,
              Home: 0,
              End: count - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
            onSelect(options[next]!.id);
          }}
        >
          {Icon && <Icon size={17} aria-hidden="true" />}
          {label}
        </button>
      ))}
    </div>
  );
}

function thumbnail(slot: Slot, id: string, equipped: EquippedCosmetics): EquippedCosmetics {
  if (slot === "costume") return mannequins.get(id)!;
  if (slot === "pet") return { character: DEFAULT_AVATAR_CHARACTER_ID, pet: id };
  // Frame the wearer's own face without the other accessories obstructing the item.
  return {
    character: resolveAvatarCharacterId(equipped),
    appearance: equipped.appearance,
    [slot]: id,
  };
}

export function AvatarItemEditor({
  equipped,
  onChange,
  color,
  onColorChange,
  initialColor,
}: {
  equipped: EquippedCosmetics;
  onChange: (next: EquippedCosmetics) => void;
  color: string;
  onColorChange: (next: string) => void;
  initialColor: string;
}) {
  const character = resolveAvatarCharacterId(equipped);
  const robot = character === "char-robot";
  const [slot, setSlot] = useState<Slot>(robot ? "hat" : "costume");
  const costume = slot === "costume";
  const selected = costume ? resolveAvatarAppearance(equipped).costume : equipped[slot];
  const options = catalog[slot];
  const current = options.find(({ id }) => id === selected);
  const category = categories.find(({ id }) => id === slot)!;
  const remove = costume ? "의상 초기화" : slot === "pet" ? "펫 없이" : "착용 안 함";

  function choose(id?: string) {
    if (slot === "costume") {
      onChange(customizeAvatar(equipped, { costume: id === character ? undefined : id }));
    } else {
      onChange({ ...equipped, [slot]: id === selected ? undefined : id });
    }
  }

  return (
    <div className="fp-items">
      <AvatarEditorTabs label="아이템 종류" options={categories} value={slot} onSelect={setSlot} />
      <div role="tabpanel" aria-label={category.label} className="fp-item-panel">
        {costume && robot ? (
          <p className="fp-item-hint">
            로봇은 전용 수트를 입어요. 외모에서 사람으로 전환하면 의상을 바꿀 수 있어요.
          </p>
        ) : (
          <>
            <div className="fp-item-summary">
              <span>{current?.name ?? `${category.label} ${options.length}종`}</span>
              <button
                type="button"
                onClick={() => choose()}
                disabled={costume ? selected === character : !selected}
              >
                {costume ? (
                  <RotateCcw size={14} aria-hidden="true" />
                ) : (
                  <X size={15} aria-hidden="true" />
                )}
                {remove}
              </button>
            </div>
            <ul className="fp-item-grid" data-slot={slot}>
              {options.map(({ id, name }) => (
                <li key={id}>
                  <button
                    type="button"
                    className="fp-item-card"
                    aria-pressed={selected === id}
                    onClick={() => choose(id)}
                  >
                    <span className="fp-item-figure" aria-hidden="true" data-item={id}>
                      <Avatar3DSnapshot
                        equipped={thumbnail(slot, id, equipped)}
                        focus={slot === "pet" || slot === "costume" ? slot : "portrait"}
                        color={initialColor}
                        size={160}
                        alt=""
                      />
                    </span>
                    <span className="fp-item-name">{name}</span>
                    {selected === id && (
                      <span className="fp-item-check" aria-hidden="true">
                        <Check size={13} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {costume && (
          <AvatarPalette
            label="포인트 아우라"
            options={FREE_AVATAR_ACCENT_COLORS}
            original={initialColor.toUpperCase()}
            value={color}
            onPick={onColorChange}
          />
        )}
      </div>
    </div>
  );
}
