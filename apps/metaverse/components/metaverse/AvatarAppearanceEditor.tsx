"use client";

import { useId, useRef, type ReactNode } from "react";
import { Bot, UserRound } from "lucide-react";
import {
  applyAvatarPreset,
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
  classic: "M6 16C6 -2 34 -2 34 16C34 26 27 35 20 35S6 26 6 16Z",
  round: "M2 19C2 -1 38 -1 38 19C38 39 2 39 2 19Z",
  heart: "M3 15C3 6 12 0 20 5C28 0 37 6 37 15C37 24 23 35 20 35S3 24 3 15Z",
  square: "M4 16Q4 3 18 3H22Q36 3 36 16V27Q36 34 29 34H11Q4 34 4 27Z",
  long: "M9 15C9 -2 31 -2 31 15V23C31 40 9 40 9 23Z",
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

// Small silhouettes keep all cuts visible without allocating another set of WebGL previews.
const hairPaths: Record<AvatarAppearance["hair"], string> = {
  bun: "M7 26Q2 12 12 8C10 -2 26 -2 24 8Q34 12 29 26L27 17Q21 16 18 11Q15 16 9 17Z",
  buns: "M7 15a6 6 0 1 1 6-9Q18 4 23 6a6 6 0 1 1 6 9l-1 7-3-7-6-3q-3 4-9 5l-2 5Z",
  bob: "M4 24Q3 4 18 4T32 24l-7 2-1-10h-3l-1-5-1 5h-8l-1 10Z",
  waves:
    "M3 28Q6 25 3 21Q0 17 5 13C7 0 28 0 31 13Q36 17 33 21Q30 24 33 28Q23 29 26 17Q17 16 14 11L10 17Q13 29 3 28Z",
  pony: "M6 20Q1 7 13 5Q18 3 25 6Q32 10 29 20L26 16Q21 15 19 10Q16 16 9 17Z",
  twins:
    "M10 27Q1 27 1 19Q1 15 5 15C5 0 31 0 31 15Q35 15 35 19Q35 27 26 27L28 18Q21 16 20 11Q16 16 8 18Z",
  sleek: "M4 28V16Q4 3 18 3Q32 3 32 16V28Q29 30 25 28V16H21L20 13L19 16H15L14 14L13 16H11V28Q8 30 4 28Z",
  side: "M6 21Q2 6 16 5L14 2Q32 3 30 18L27 20L25 12Q15 20 9 17L11 14Z",
  crop: "M7 20Q3 11 9 7Q12 4 18 4Q32 4 29 20L26 14L23 16L21 13L18 16L15 13L12 16L10 14Z",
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
      {cut === "pony" && <path fill={color} d="M12 7Q18 -3 28 4Q36 10 30 23L24 13Z" />}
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
      {cut === "pony" && <path d="M18 5Q22 2 26 7" stroke="#FF704D" strokeWidth="2" fill="none" />}
      {cut === "twins" && <path d="M4 16L7 17M29 17L32 16" stroke="#36BE9D" strokeWidth="2" />}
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
                  <ellipse rx={shape === "round" ? 4.2 : shape === "puppy" ? 6.3 : 5.8} ry="6.8" />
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
            <AvatarPalette
              label="피부 톤"
              value={look.skin}
              options={AVATAR_SKIN_COLORS}
              original={original.skin}
              onPick={(skin) => edit({ skin: skin === original.skin ? undefined : skin })}
            />
          </div>
          <Choices
            label="얼굴형"
            options={AVATAR_FACES}
            value={look.face}
            onPick={(face) => edit({ face })}
            icon={(c) => <FaceIcon shape={c.id} skin={look.skin} />}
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
