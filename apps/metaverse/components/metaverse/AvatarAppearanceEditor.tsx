"use client";

import { useId, useRef, type ReactNode } from "react";
import { Bot, UserRound } from "lucide-react";
import {
  applyAvatarPreset,
  AVATAR_AGES,
  AVATAR_EYES,
  AVATAR_EYE_COLORS,
  AVATAR_FACES,
  AVATAR_HAIRCUTS,
  AVATAR_SKIN_COLORS,
  customizeAvatar,
  DEFAULT_AVATAR_CHARACTER_ID,
  FREE_HAIR_COLORS,
  resolveAvatarAppearance,
  resolveAvatarCharacterId,
  type AvatarAppearance,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import "./AvatarAppearanceEditor.css";

type Choice = { id: string; name: string };

const facePaths: Record<AvatarAppearance["face"], string> = {
  classic: "M6 16C6 -1 34 -1 34 16C34 26 27 35 20 35S6 26 6 16Z",
  round: "M3 19C3 -2 37 -2 37 19C37 39 3 39 3 19Z",
  heart: "M4 14C4 5 13 1 20 6C27 1 36 5 36 14C36 22 25 35 20 35S4 22 4 14Z",
  square: "M5 14Q5 4 16 4H24Q35 4 35 14V26Q35 34 27 34H13Q5 34 5 26Z",
  long: "M8 18C8 -4 32 -4 32 18C32 43 8 43 8 18Z",
};

function FaceIcon({ shape, skin }: { shape: AvatarAppearance["face"]; skin: string }) {
  return (
    <svg width="38" height="36" viewBox="0 0 40 38" aria-hidden="true">
      <path d={facePaths[shape]} fill={skin} stroke="#503434" strokeWidth="1.5" />
      <g fill="#34202b">
        <ellipse cx="14.5" cy="18.5" rx="1.8" ry="2.5" />
        <ellipse cx="25.5" cy="18.5" rx="1.8" ry="2.5" />
      </g>
      <path d="M17 24Q20 27 23 24" stroke="#65253c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// Small silhouettes keep all ten cuts visible without allocating another set of WebGL previews.
const hairPaths: Record<AvatarAppearance["hair"], string> = {
  buns: "M7 15a6 6 0 1 1 6-9Q18 4 23 6a6 6 0 1 1 6 9l-1 7-3-7-6-3q-3 4-9 5l-2 5Z",
  bob: "M4 24Q3 4 18 4T32 24l-7 2-1-10h-3l-1-5-1 5h-8l-1 10Z",
  waves:
    "M1 26C9 20 2 5 17 3C34 3 26 19 35 24Q32 30 25 27L24 16Q17 15 14 10L10 17L11 27Q5 30 1 26Z",
  pony: "M5 20Q2 4 18 4L24 6Q32 2 33 13L35 24Q28 25 28 13L26 21L23 16L16 11Q15 15 8 16Z",
  twins:
    "M1 27L3 13Q3 9 8 10C12 1 24 1 28 10Q33 9 33 13L35 27L29 24L28 15L25 20L24 15L18 11L11 16L9 20L8 15L6 25Z",
  sleek: "M5 28L6 14Q7 4 18 3Q30 3 31 15L32 28H24L25 16L17 9L11 16L12 28Z",
  side: "M6 21Q2 6 16 5L14 2Q32 3 30 18L27 20L25 12Q15 20 9 17L11 14Z",
  crop: "M7 19L4 10L8 11L7 5L13 7L16 2L20 6L26 4L25 8L31 8L29 19L26 15L18 13L13 15L10 13Z",
  curls:
    "M7 20Q0 17 5 12Q2 6 10 7Q12 1 17 5Q23 0 26 6Q34 5 31 12Q35 18 28 20L25 15Q21 18 18 14Q15 19 11 15Z",
  part: "M7 21Q1 9 9 6Q13 3 18 6C27 0 35 12 29 21L26 16Q20 14 18 10Q16 15 10 16Z",
};

function HairIcon({
  cut,
  color,
  skin,
}: {
  cut: AvatarAppearance["hair"];
  color: string;
  skin: string;
}) {
  return (
    <svg width="36" height="30" viewBox="0 0 36 30" aria-hidden="true">
      <rect
        x="8"
        y="8"
        width="20"
        height="19"
        rx="9"
        fill={skin}
        stroke="#522820"
        strokeOpacity=".14"
      />
      <path fill={color} d={hairPaths[cut]} />
      <path d="M14 19v1m8-1v1" stroke="#281A27" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

function EyeIcon({ shape, color }: { shape: AvatarAppearance["eyes"]; color: string }) {
  const ink = "#24142b";
  return (
    <svg width="38" height="22" viewBox="0 0 38 22" aria-hidden="true">
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${19 + s * 9.5} 11) scale(${s} 1)`}>
          {shape === "smile" ? (
            <path d="M-6 2Q0-8 6 2" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          ) : (
            <g transform={shape === "puppy" ? "rotate(19)" : undefined}>
              <g fill={color} stroke={ink} strokeWidth="1.6" strokeLinejoin="round">
                {shape === "cat" ? (
                  <path d="M-7 2Q-4-5 7-6Q4 8-7 2Z" />
                ) : shape === "cool" ? (
                  <path d="M-6-1L6-4Q6 4 0 4Q-5 4-6-1Z" />
                ) : shape === "sleepy" ? (
                  <path d="M-6 0H6Q5 6 0 6Q-5 6-6 0Z" />
                ) : (
                  <ellipse rx={shape === "puppy" ? 6.3 : 5.8} ry="6.8" />
                )}
              </g>
              {shape === "heart" ? (
                <path d="M0 5C-9-2-4-7 0-3C4-7 9-2 0 5Z" fill="#ff476c" stroke="white" strokeWidth=".8" />
              ) : shape === "sparkle" ? (
                <path d="M0-6L1.5-1.6L5 0L1.5 1.5L0 6L-1.5 1.5L-5 0L-1.5-1.6Z" fill="white" />
              ) : (
                <>
                  {shape === "cat" ? (
                    <path d="M0-4Q3.5-1 0 3Q-3.5-1 0-4Z" fill={ink} />
                  ) : shape === "sleepy" ? (
                    <path d="M-3 0H3C3 5-3 5-3 0Z" fill={ink} />
                  ) : shape === "cool" ? (
                    <path d="M-3-1L3-3C4 4-3 4-3-1Z" fill={ink} />
                  ) : (
                    <ellipse cy="-.5" rx={shape === "puppy" ? 4.4 : 3.2} ry="4.3" fill={ink} />
                  )}
                  <circle cx="-1.6" cy={shape === "sleepy" ? 1.8 : shape === "cool" ? 0 : -1.9} r={shape === "puppy" ? 2.1 : 1.3} fill="white" />
                  {shape === "puppy" && <circle cx="2.4" cy="2" r="1.2" fill="white" />}
                </>
              )}
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

function Choices<T extends Choice>({
  label,
  options,
  value,
  onPick,
  icon,
  palette = false,
  columns = 5,
}: {
  label: string;
  options: readonly T[];
  value: string;
  onPick: (id: T["id"]) => void;
  icon?: (option: T) => ReactNode;
  palette?: boolean;
  columns?: number;
}) {
  const name = useId();
  return (
    <fieldset className="fp-choices">
      <legend>
        {label}
        {palette && <span>{options.find((o) => o.id === value)?.name}</span>}
      </legend>
      <div
        className={palette ? "fp-swatches" : "fp-tiles"}
        style={{
          gridTemplateColumns: `repeat(${palette ? options.length : Math.min(columns, options.length)}, minmax(0,1fr))`,
        }}
      >
        {options.map((option) => (
          <label key={option.id} title={option.name}>
            <input
              type="radio"
              name={name}
              aria-label={option.name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onPick(option.id)}
            />
            <span>
              {icon?.(option)}
              {!palette && option.name}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Swatch = { hex: string; name: string };

export function AvatarPalette({
  label,
  value,
  options,
  onPick,
  original,
}: {
  label: string;
  value: string;
  options: readonly Swatch[];
  onPick: (hex: string) => void;
  original?: string;
}) {
  const colors =
    original && !options.some((c) => c.hex === original)
      ? [{ hex: original, name: "기본색" }, ...options]
      : options;
  return (
    <Choices
      label={label}
      value={value.toUpperCase()}
      palette
      options={colors.map((c) => ({ id: c.hex, name: c.name }))}
      onPick={onPick}
      icon={(c) => <i style={{ backgroundColor: c.id }} />}
    />
  );
}

export function AvatarAppearanceEditor({
  equipped,
  onChange,
}: {
  equipped: EquippedCosmetics;
  onChange: (next: EquippedCosmetics) => void;
}) {
  const character = resolveAvatarCharacterId(equipped);
  const robot = character === "char-robot";
  // Keep the human draft local to this editing session. Accessories follow
  // the wearer, including any that were removed in robot mode.
  const human = useRef<EquippedCosmetics>({ character: DEFAULT_AVATAR_CHARACTER_ID });
  function switchMode() {
    if (robot) {
      const { hat, eyewear, pet } = equipped;
      onChange({ ...human.current, hat, eyewear, pet });
    } else {
      human.current = equipped;
      onChange(applyAvatarPreset(equipped, "char-robot"));
    }
  }
  const look = resolveAvatarAppearance(equipped);
  const original = resolveAvatarAppearance({ character });
  const edit = (patch: Partial<AvatarAppearance>) => onChange(customizeAvatar(equipped, patch));

  return (
    <div className="fp-appearance">
      {robot ? (
        <div className="fp-robot">
          <strong>로봇 캐릭터를 선택했어요.</strong>
          <p>의상 · 아이템에서 모자와 안경, 펫을 골라 보세요.</p>
        </div>
      ) : (
        <>
          <div className="fp-basis">
            <Choices
              label="성별"
              value={look.gender}
              options={
                [
                  { id: "female", name: "여성" },
                  { id: "male", name: "남성" },
                ] as const
              }
              onPick={(gender) => edit({ gender })}
            />
            <Choices
              label="연령대"
              value={look.age}
              options={AVATAR_AGES}
              onPick={(age) => edit({ age })}
            />
          </div>
          <Choices
            label="얼굴형"
            options={AVATAR_FACES}
            value={look.face}
            onPick={(face) => edit({ face })}
            icon={(c) => <FaceIcon shape={c.id} skin={look.skin} />}
          />
          <AvatarPalette
            label="피부 톤"
            value={look.skin}
            options={AVATAR_SKIN_COLORS}
            original={original.skin}
            onPick={(skin) => edit({ skin: skin === original.skin ? undefined : skin })}
          />
          <Choices
            label="헤어스타일"
            value={look.hair}
            options={AVATAR_HAIRCUTS}
            onPick={(hair) => edit({ hair })}
            icon={(c) => <HairIcon cut={c.id} color={look.hairColor} skin={look.skin} />}
          />
          <AvatarPalette
            label="헤어 컬러"
            value={look.hairColor}
            options={FREE_HAIR_COLORS}
            original={original.hairColor}
            onPick={(hairColor) =>
              edit({ hairColor: hairColor === original.hairColor ? undefined : hairColor })
            }
          />
          <Choices
            label="눈 모양"
            columns={4}
            value={look.eyes}
            options={AVATAR_EYES}
            onPick={(eyes) => edit({ eyes })}
            icon={(c) => <EyeIcon shape={c.id} color={look.eyeColor} />}
          />
          <AvatarPalette
            label="눈동자 색"
            value={look.eyeColor}
            options={AVATAR_EYE_COLORS}
            onPick={(eyeColor) => edit({ eyeColor })}
          />
          {(look.eyes === "smile" || equipped.eyewear === "eye-sunglasses") && (
            <p className="fp-eye-note">
              {look.eyes === "smile"
                ? "눈웃음에서는 눈동자 색이 살짝만 보여요."
                : "선글라스를 벗으면 눈동자 색을 더 잘 볼 수 있어요."}
            </p>
          )}
        </>
      )}
      <button type="button" className="fp-mode-switch" onClick={switchMode}>
        {robot ? <UserRound size={17} aria-hidden="true" /> : <Bot size={18} aria-hidden="true" />}
        {robot ? "사람으로 전환" : "로봇으로 전환"}
      </button>
    </div>
  );
}
