"use client";

import { useId } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";

interface AvatarPreviewProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
}

/**
 * 입장 화면·HUD·상점 미리보기·마이룸에서 공통 재사용되는 고품질 치비 아바타 SVG 렌더러.
 */
export function AvatarPreview({
  color,
  equipped = {},
  size = 64,
  className = "",
}: AvatarPreviewProps) {
  const uid = useId().replace(/:/g, "");
  const hasCape = equipped.outfit === "outfit-cape";
  const hasHoodie = equipped.outfit === "outfit-hoodie";
  const shirtColor = hasHoodie ? "#10b981" : color;

  const skinGradId = `skin-${uid}`;
  const capeGradId = `cape-${uid}`;
  const crownGradId = `crown-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skinGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff0d9" />
          <stop offset="100%" stopColor="#fbd9b0" />
        </linearGradient>
        <linearGradient id={capeGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id={crownGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {/* 바닥 그림자 */}
      <ellipse cx="48" cy="87" rx="20" ry="5.5" fill="rgba(15,23,42,0.14)" />

      {/* 별빛 히어로 망토 (뒤쪽 레이어) */}
      {hasCape && (
        <g>
          <path
            d="M27 52 L14 81 Q48 89 82 81 L69 52 Z"
            fill={`url(#${capeGradId})`}
            stroke="#3b0764"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* 망토 반짝임 별 */}
          <circle cx="24" cy="73" r="1.8" fill="#fef08a" />
          <circle cx="72" cy="72" r="2.1" fill="#fef08a" />
          <circle cx="30" cy="63" r="1.2" fill="#e9d5ff" />
          <circle cx="66" cy="64" r="1.3" fill="#e9d5ff" />
        </g>
      )}

      {/* 뒷머리 볼륨 */}
      <ellipse
        cx="48"
        cy="34"
        rx="22"
        ry="20"
        fill="#3b261d"
        stroke="#1e120d"
        strokeWidth="2.2"
      />

      {/* 다리 & 스니커즈 */}
      <g>
        <rect
          x="36"
          y="71"
          width="9"
          height="11"
          rx="4"
          fill="#1e293b"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <rect
          x="51"
          y="71"
          width="9"
          height="11"
          rx="4"
          fill="#1e293b"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <rect
          x="34"
          y="78"
          width="12"
          height="6.5"
          rx="3.2"
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <rect
          x="50"
          y="78"
          width="12"
          height="6.5"
          rx="3.2"
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <line x1="36" y1="81.5" x2="44" y2="81.5" stroke={shirtColor} strokeWidth="2" strokeLinecap="round" />
        <line x1="52" y1="81.5" x2="60" y2="81.5" stroke={shirtColor} strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* 양팔 & 손 */}
      <g>
        <path
          d="M31 55 Q23 60 25 69"
          fill="none"
          stroke={shirtColor}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M31 55 Q23 60 25 69"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.22"
        />
        <circle
          cx="25"
          cy="70"
          r="4.2"
          fill={`url(#${skinGradId})`}
          stroke="#0f172a"
          strokeWidth="2"
        />

        <path
          d="M65 55 Q73 60 71 69"
          fill="none"
          stroke={shirtColor}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M65 55 Q73 60 71 69"
          fill="none"
          stroke="#0f172a"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.22"
        />
        <circle
          cx="71"
          cy="70"
          r="4.2"
          fill={`url(#${skinGradId})`}
          stroke="#0f172a"
          strokeWidth="2"
        />
      </g>

      {/* 상체 의상 */}
      <rect
        x="30"
        y="50"
        width="36"
        height="25"
        rx="11"
        fill={shirtColor}
        stroke="#0f172a"
        strokeWidth="2.2"
      />
      {/* 의상 하이라이트 */}
      <path
        d="M35 54 Q48 51 61 54"
        fill="none"
        stroke="rgba(255,255,255,0.38)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* 흰색 카라 / 넥라인 */}
      <path
        d="M41 50 Q48 56 55 50"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {hasHoodie ? (
        <g>
          {/* 후드 끈 & 캥거루 포켓 */}
          <path
            d="M43 54 L43 62 M53 54 L53 62"
            stroke="#ecfdf5"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="43" cy="63" r="1.4" fill="#d1fae5" />
          <circle cx="53" cy="63" r="1.4" fill="#d1fae5" />
          <rect
            x="38"
            y="64"
            width="20"
            height="8"
            rx="4"
            fill="#059669"
            stroke="#064e3b"
            strokeWidth="1.4"
          />
        </g>
      ) : (
        /* 기본 티셔츠 작은 별 배지 */
        <circle cx="57" cy="61" r="2.6" fill="rgba(255,255,255,0.85)" />
      )}

      {/* 망토 앞면 황금 버클 브로치 */}
      {hasCape && (
        <circle
          cx="48"
          cy="54"
          r="3.8"
          fill="#facc15"
          stroke="#854d0e"
          strokeWidth="1.6"
        />
      )}

      {/* 귀 */}
      <circle
        cx="28.5"
        cy="36"
        r="4.2"
        fill={`url(#${skinGradId})`}
        stroke="#0f172a"
        strokeWidth="2"
      />
      <circle
        cx="67.5"
        cy="36"
        r="4.2"
        fill={`url(#${skinGradId})`}
        stroke="#0f172a"
        strokeWidth="2"
      />

      {/* 얼굴 */}
      <ellipse
        cx="48"
        cy="35"
        rx="18.5"
        ry="17.2"
        fill={`url(#${skinGradId})`}
        stroke="#0f172a"
        strokeWidth="2.2"
      />

      {/* 앞머리 & 옆머리 */}
      <path
        d="M29 33 C29 20, 38 15, 48 15 C58 15, 67 20, 67 33 C64 27, 60 25, 56 27 C53 23, 47 22, 43 27 C39 24, 34 26, 29 33 Z"
        fill="#3b261d"
        stroke="#1e120d"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* 머리카락 광택 하이라이트 */}
      <path
        d="M38 20 Q46 17 55 20"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* 눈썹 */}
      <path
        d="M37.5 31.5 Q40.5 30 43 31.3 M53 31.3 Q55.5 30 58.5 31.5"
        fill="none"
        stroke="#3b261d"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* 반짝이는 치비 눈 */}
      <g>
        <ellipse cx="40.5" cy="36.2" rx="3" ry="3.4" fill="#0f172a" />
        <circle cx="39.5" cy="35" r="1.2" fill="#ffffff" />
        <circle cx="41.5" cy="37.2" r="0.6" fill="#ffffff" />

        <ellipse cx="55.5" cy="36.2" rx="3" ry="3.4" fill="#0f172a" />
        <circle cx="54.5" cy="35" r="1.2" fill="#ffffff" />
        <circle cx="56.5" cy="37.2" r="0.6" fill="#ffffff" />
      </g>

      {/* 볼터치 */}
      <ellipse cx="34.5" cy="40.5" rx="3.5" ry="2" fill="#fb7185" opacity="0.55" />
      <ellipse cx="61.5" cy="40.5" rx="3.5" ry="2" fill="#fb7185" opacity="0.55" />

      {/* 밝은 미소 */}
      <path
        d="M44 42.5 Q48 46.5 52 42.5"
        fill="none"
        stroke="#7c2d12"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* 안경 / 선글라스 */}
      {equipped.eyewear === "eye-sunglasses" && (
        <g>
          <rect
            x="32.5"
            y="31.5"
            width="13.5"
            height="9.2"
            rx="3.5"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1.4"
          />
          <rect
            x="50"
            y="31.5"
            width="13.5"
            height="9.2"
            rx="3.5"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1.4"
          />
          <line x1="46" y1="35" x2="50" y2="35" stroke="#0f172a" strokeWidth="2.2" />
          {/* 렌즈 반사광 */}
          <line x1="35.5" y1="38.2" x2="39.5" y2="33.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="53" y1="38.2" x2="57" y2="33.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {equipped.eyewear === "eye-glasses" && (
        <g>
          <circle cx="40.5" cy="36.2" r="6" fill="rgba(224,231,255,0.28)" stroke="#4f46e5" strokeWidth="2" />
          <circle cx="55.5" cy="36.2" r="6" fill="rgba(224,231,255,0.28)" stroke="#4f46e5" strokeWidth="2" />
          <line x1="46.5" y1="36" x2="49.5" y2="36" stroke="#4f46e5" strokeWidth="2" />
          <line x1="37.5" y1="33.5" x2="39.2" y2="32.5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="52.5" y1="33.5" x2="54.2" y2="32.5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )}

      {/* 모자 / 머리띠 / 왕관 */}
      {equipped.hat === "hat-cap" && (
        <g>
          <path
            d="M28 26 Q48 7 68 26 Z"
            fill="#2563eb"
            stroke="#0f172a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M48 14 L48 24" stroke="#60a5fa" strokeWidth="1.4" opacity="0.7" />
          <rect
            x="25"
            y="22.5"
            width="48"
            height="5.5"
            rx="2.8"
            fill="#1d4ed8"
            stroke="#0f172a"
            strokeWidth="2"
          />
          <circle cx="48" cy="19.5" r="3" fill="#ffffff" />
          <circle cx="48" cy="19.5" r="1.4" fill="#facc15" />
        </g>
      )}
      {equipped.hat === "hat-cat-ears" && (
        <g>
          {/* 머리띠 아치 */}
          <path
            d="M30 24 Q48 11 66 24"
            fill="none"
            stroke="#db2777"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* 왼쪽 귀 */}
          <polygon
            points="28,23 32,8 42,18"
            fill="#f472b6"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="31.5,20 33.5,12 39,18" fill="#fbcfe8" />
          {/* 오른쪽 귀 */}
          <polygon
            points="68,23 64,8 54,18"
            fill="#f472b6"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="64.5,20 62.5,12 57,18" fill="#fbcfe8" />
        </g>
      )}
      {equipped.hat === "hat-crown" && (
        <g>
          <polygon
            points="32,20 35,7 42,14 48,4 54,14 61,7 64,20"
            fill={`url(#${crownGradId})`}
            stroke="#854d0e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect
            x="32"
            y="18"
            width="32"
            height="4"
            rx="2"
            fill="#eab308"
            stroke="#854d0e"
            strokeWidth="1.6"
          />
          <circle cx="48" cy="14" r="2.2" fill="#ef4444" />
          <circle cx="38" cy="15.5" r="1.7" fill="#10b981" />
          <circle cx="58" cy="15.5" r="1.7" fill="#3b82f6" />
        </g>
      )}

      {/* 유스핀 새싹 펫 */}
      {equipped.pet === "pet-sprout" && (
        <g transform="translate(69, 55)">
          <ellipse cx="11" cy="24" rx="8" ry="2.6" fill="rgba(15,23,42,0.14)" />
          <ellipse
            cx="11"
            cy="15"
            rx="9.5"
            ry="8.5"
            fill="#86efac"
            stroke="#14532d"
            strokeWidth="1.8"
          />
          <ellipse cx="8" cy="11.5" rx="3" ry="1.8" fill="rgba(255,255,255,0.55)" />
          {/* 새싹 잎사귀 */}
          <path
            d="M11 7 C9 1, 3 0, 2 4 C5 6, 8 7, 11 7 Z"
            fill="#22c55e"
            stroke="#14532d"
            strokeWidth="1.3"
          />
          <path
            d="M11 7 C13 1, 19 0, 20 4 C17 6, 14 7, 11 7 Z"
            fill="#16a34a"
            stroke="#14532d"
            strokeWidth="1.3"
          />
          <circle cx="8" cy="15.5" r="1.3" fill="#14532d" />
          <circle cx="14" cy="15.5" r="1.3" fill="#14532d" />
          <circle cx="5.8" cy="17.2" r="1.2" fill="#fb7185" opacity="0.6" />
          <circle cx="16.2" cy="17.2" r="1.2" fill="#fb7185" opacity="0.6" />
          <path
            d="M9.5 17.5 Q11 19.2 12.5 17.5"
            fill="none"
            stroke="#14532d"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}
