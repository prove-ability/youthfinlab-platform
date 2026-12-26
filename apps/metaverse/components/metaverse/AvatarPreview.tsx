"use client";

import type { EquippedCosmetics } from "@repo/utils/metaverse";

interface AvatarPreviewProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
}

/**
 * 입장 화면·HUD·상점 미리보기·마이룸에서 공통 재사용되는 아바타 SVG 렌더러.
 */
export function AvatarPreview({
  color,
  equipped = {},
  size = 64,
  className = "",
}: AvatarPreviewProps) {
  const hasCape = equipped.outfit === "outfit-cape";
  const hasHoodie = equipped.outfit === "outfit-hoodie";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* 그림자 */}
      <ellipse cx="40" cy="72" rx="18" ry="5" fill="rgba(15,23,42,0.14)" />

      {/* 별빛 망토 */}
      {hasCape && (
        <path
          d="M22 44 L14 68 Q40 74 66 68 L58 44 Z"
          fill="#7c3aed"
          stroke="#4c1d95"
          strokeWidth="2"
        />
      )}

      {/* 몸통 */}
      <rect
        x="24"
        y="43"
        width="32"
        height="24"
        rx="10"
        fill={hasHoodie ? "#10b981" : color}
        stroke="#0f172a"
        strokeWidth="2.2"
      />
      {hasHoodie && (
        <path
          d="M33 45 L33 55 M47 45 L47 55"
          stroke="#ecfdf5"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}

      {/* 머리 */}
      <circle
        cx="40"
        cy="30"
        r="16"
        fill="#fde6c4"
        stroke="#0f172a"
        strokeWidth="2.2"
      />

      {/* 눈 */}
      <circle cx="34" cy="30" r="2.2" fill="#0f172a" />
      <circle cx="46" cy="30" r="2.2" fill="#0f172a" />
      {/* 볼터치 */}
      <circle cx="29" cy="34" r="2.4" fill="#fda4af" opacity="0.7" />
      <circle cx="51" cy="34" r="2.4" fill="#fda4af" opacity="0.7" />
      {/* 미소 */}
      <path
        d="M36 36 Q40 40 44 36"
        fill="none"
        stroke="#0f172a"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* 안경/선글라스 */}
      {equipped.eyewear === "eye-sunglasses" && (
        <g>
          <rect x="27" y="25" width="11" height="8" rx="3" fill="#0f172a" />
          <rect x="42" y="25" width="11" height="8" rx="3" fill="#0f172a" />
          <line x1="38" y1="28" x2="42" y2="28" stroke="#0f172a" strokeWidth="2" />
        </g>
      )}
      {equipped.eyewear === "eye-glasses" && (
        <g fill="none" stroke="#4f46e5" strokeWidth="2">
          <circle cx="33.5" cy="30" r="5" />
          <circle cx="46.5" cy="30" r="5" />
          <line x1="38.5" y1="30" x2="41.5" y2="30" />
        </g>
      )}

      {/* 모자 */}
      {equipped.hat === "hat-cap" && (
        <g>
          <path
            d="M24 23 Q40 9 56 23 Z"
            fill="#2563eb"
            stroke="#0f172a"
            strokeWidth="2"
          />
          <rect x="22" y="20" width="38" height="4.5" rx="2" fill="#1d4ed8" />
        </g>
      )}
      {equipped.hat === "hat-cat-ears" && (
        <g>
          <polygon
            points="25,21 29,9 36,17"
            fill="#f472b6"
            stroke="#0f172a"
            strokeWidth="2"
          />
          <polygon
            points="55,21 51,9 44,17"
            fill="#f472b6"
            stroke="#0f172a"
            strokeWidth="2"
          />
        </g>
      )}
      {equipped.hat === "hat-crown" && (
        <polygon
          points="27,18 30,7 36,14 40,5 44,14 50,7 53,18"
          fill="#facc15"
          stroke="#854d0e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {/* 새싹 펫 */}
      {equipped.pet === "pet-sprout" && (
        <g transform="translate(58, 48)">
          <circle
            cx="8"
            cy="12"
            r="7"
            fill="#86efac"
            stroke="#14532d"
            strokeWidth="1.6"
          />
          <path
            d="M8 5 Q4 -2 1 3 M8 5 Q12 -2 15 3"
            fill="none"
            stroke="#16a34a"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="6" cy="12" r="1.2" fill="#14532d" />
          <circle cx="10" cy="12" r="1.2" fill="#14532d" />
        </g>
      )}
    </svg>
  );
}
