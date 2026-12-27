"use client";

import { useId } from "react";
import type { EquippedCosmetics } from "@repo/utils/metaverse";

interface AvatarPreviewProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
}

const INK = "#2A2135";

/**
 * 입장 화면·아바타 스튜디오·좌측하단 HUD·마이룸에서 공통 재사용되는
 * 고품질 한국형 SD(치비) 캐릭터 SVG 렌더러 (6종 헤어·6종 의상·6종 모자·3종 얼굴·4종 펫).
 */
export function AvatarPreview({
  color,
  equipped = {},
  size = 64,
  className = "",
}: AvatarPreviewProps) {
  const uid = useId().replace(/:/g, "");
  const hairStyle = equipped.hair ?? "hair-bob";
  const hairColor = equipped.hairColor ?? "#3B2822";
  const outfit = equipped.outfit ?? "outfit-uniform";

  const skinGradId = `sk-${uid}`;
  const eyeGradId = `ey-${uid}`;
  const capeGradId = `cp-${uid}`;
  const crownGradId = `cr-${uid}`;

  const primaryTone =
    outfit === "outfit-uniform"
      ? "#1E3A5F"
      : outfit === "outfit-hoodie"
        ? "#10B981"
        : outfit === "outfit-knit"
          ? "#FDE68A"
          : outfit === "outfit-gym"
            ? "#0EA5E9"
            : color;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skinGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF5E8" />
          <stop offset="100%" stopColor="#FCD8BA" />
        </linearGradient>
        <linearGradient id={eyeGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D162B" />
          <stop offset="100%" stopColor="#4A3A6A" />
        </linearGradient>
        <linearGradient id={capeGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#311068" />
        </linearGradient>
        <linearGradient id={crownGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="60%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
      </defs>

      {/* 부드러운 바닥 그림자 */}
      <ellipse cx="60" cy="108" rx="22" ry="5.5" fill="rgba(15,23,42,0.16)" />

      {/* 뒷머리 레이어 (헤어스타일별 실루엣) */}
      <g>
        {hairStyle === "hair-long" && (
          <path
            d="M32 44 C26 62, 27 82, 34 94 C42 98, 78 98, 86 94 C93 82, 94 62, 88 44 C85 24, 35 24, 32 44 Z"
            fill={hairColor}
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        )}
        {hairStyle === "hair-twintail" && (
          <g>
            {/* 왼쪽 트윈테일 */}
            <path
              d="M35 44 C20 46, 14 66, 22 84 C27 86, 33 78, 35 66 Z"
              fill={hairColor}
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="48" r="4" fill={color} stroke={INK} strokeWidth="1.3" />
            {/* 오른쪽 트윈테일 */}
            <path
              d="M85 44 C100 46, 106 66, 98 84 C93 86, 87 78, 85 66 Z"
              fill={hairColor}
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="88" cy="48" r="4" fill={color} stroke={INK} strokeWidth="1.3" />
            <ellipse cx="60" cy="44" rx="26" ry="24" fill={hairColor} stroke={INK} strokeWidth="1.6" />
          </g>
        )}
        {hairStyle === "hair-ponytail" && (
          <g>
            <path
              d="M78 30 C95 28, 103 48, 96 72 C90 73, 84 62, 82 48 Z"
              fill={hairColor}
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="77" y="29" width="6.5" height="9" rx="3" fill={color} stroke={INK} strokeWidth="1.3" />
            <ellipse cx="60" cy="44" rx="25.5" ry="23.5" fill={hairColor} stroke={INK} strokeWidth="1.6" />
          </g>
        )}
        {hairStyle === "hair-fluffy" && (
          <g fill={hairColor} stroke={INK} strokeWidth="1.6">
            <circle cx="37" cy="48" r="14" />
            <circle cx="83" cy="48" r="14" />
            <circle cx="44" cy="30" r="14" />
            <circle cx="76" cy="30" r="14" />
            <ellipse cx="60" cy="44" rx="26" ry="23" stroke="none" />
          </g>
        )}
        {(hairStyle === "hair-bob" || hairStyle === "hair-short") && (
          <path
            d={
              hairStyle === "hair-bob"
                ? "M33 44 C32 23, 88 23, 87 44 C88 58, 85 69, 77 73 L43 73 C35 69, 32 58, 33 44 Z"
                : "M34 44 C34 22, 86 22, 86 44 C86 53, 82 59, 76 62 L44 62 C38 59, 34 53, 34 44 Z"
            }
            fill={hairColor}
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        )}
      </g>

      {/* 별빛 망토 (뒤쪽 레이어) */}
      {outfit === "outfit-cape" && (
        <g>
          <path
            d="M36 68 L22 100 Q60 109 98 100 L84 68 Z"
            fill={`url(#${capeGradId})`}
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="91" r="2" fill="#FEF08A" />
          <circle cx="86" cy="90" r="2.2" fill="#FEF08A" />
          <circle cx="40" cy="80" r="1.2" fill="#DDD6FE" />
          <circle cx="80" cy="81" r="1.3" fill="#DDD6FE" />
        </g>
      )}

      {/* 다리 & 로우탑 스니커즈 */}
      <g>
        <rect x="47" y="90" width="9" height="12" rx="4.2" fill="#1E293B" stroke={INK} strokeWidth="1.5" />
        <rect x="64" y="90" width="9" height="12" rx="4.2" fill="#1E293B" stroke={INK} strokeWidth="1.5" />
        {/* 신발 */}
        <path
          d="M44 100 Q44 96 49 96 L56 96 Q58 96 58 100 L58 103 Q58 105 55 105 L46 105 Q44 105 44 103 Z"
          fill="#FFFFFF"
          stroke={INK}
          strokeWidth="1.5"
        />
        <path
          d="M62 100 Q62 96 67 96 L74 96 Q76 96 76 100 L76 103 Q76 105 73 105 L64 105 Q62 105 62 103 Z"
          fill="#FFFFFF"
          stroke={INK}
          strokeWidth="1.5"
        />
        <line x1="46" y1="102" x2="56" y2="102" stroke={primaryTone} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="64" y1="102" x2="74" y2="102" stroke={primaryTone} strokeWidth="2.2" strokeLinecap="round" />
      </g>

      {/* 양팔 & 손 */}
      <g>
        {outfit === "outfit-varsity" ? (
          <>
            <path d="M42 71 Q33 77 35 86" fill="none" stroke="#F8FAFC" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M42 71 Q33 77 35 86" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity="0.28" />
            <path d="M78 71 Q87 77 85 86" fill="none" stroke="#F8FAFC" strokeWidth="8.5" strokeLinecap="round" />
            <path d="M78 71 Q87 77 85 86" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity="0.28" />
          </>
        ) : (
          <>
            <path d="M42 71 Q33 77 35 86" fill="none" stroke={primaryTone} strokeWidth="8.5" strokeLinecap="round" />
            <path d="M78 71 Q87 77 85 86" fill="none" stroke={primaryTone} strokeWidth="8.5" strokeLinecap="round" />
          </>
        )}
        <circle cx="35" cy="87" r="4.2" fill={`url(#${skinGradId})`} stroke={INK} strokeWidth="1.5" />
        <circle cx="85" cy="87" r="4.2" fill={`url(#${skinGradId})`} stroke={INK} strokeWidth="1.5" />
      </g>

      {/* 상체 의상 */}
      <g>
        <rect
          x="41"
          y="65"
          width="38"
          height="28"
          rx="12"
          fill={primaryTone}
          stroke={INK}
          strokeWidth="1.6"
        />

        {/* 1. 유스핀 교복 블레이저 */}
        {outfit === "outfit-uniform" && (
          <g>
            {/* 흰 셔츠 V넥 */}
            <polygon points="52,65 60,79 68,65" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
            {/* 넥타이 */}
            <polygon points="58,69 62,69 63,80 60,84 57,80" fill={color} />
            {/* 금색 교표 배지 */}
            <circle cx="71" cy="75" r="2.8" fill="#FACC15" stroke="#92400E" strokeWidth="1" />
            {/* 블레이저 라펠 */}
            <path d="M51 66 L56 77 M69 66 L64 77" stroke="#0F172A" strokeWidth="1.2" opacity="0.45" />
          </g>
        )}

        {/* 2. 캠퍼스 바시티 점퍼 */}
        {outfit === "outfit-varsity" && (
          <g>
            <line x1="60" y1="67" x2="60" y2="91" stroke="#FFFFFF" strokeWidth="2" opacity="0.85" />
            <circle cx="60" cy="72" r="1.4" fill="#E2E8F0" />
            <circle cx="60" cy="79" r="1.4" fill="#E2E8F0" />
            <circle cx="60" cy="86" r="1.4" fill="#E2E8F0" />
            <text
              x="70"
              y="78"
              fill="#FFFFFF"
              fontSize="8.5"
              fontWeight="900"
              textAnchor="middle"
              fontFamily="Pretendard, sans-serif"
            >
              Y
            </text>
          </g>
        )}

        {/* 3. 민트 시그니처 후드 */}
        {outfit === "outfit-hoodie" && (
          <g>
            <path d="M50 66 Q60 72 70 66" fill="none" stroke="#065F46" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M55 70 L55 79 M65 70 L65 79" stroke="#ECFDF5" strokeWidth="2" strokeLinecap="round" />
            <rect x="49" y="81" width="22" height="8.5" rx="4" fill="#059669" stroke="#064E3B" strokeWidth="1.1" />
          </g>
        )}

        {/* 4. 크림 케이블 니트 */}
        {outfit === "outfit-knit" && (
          <g>
            <polygon points="52,65 60,74 68,65" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" />
            <path
              d="M47 76 L52 81 L57 76 L62 81 L67 76 L72 81"
              fill="none"
              stroke="#D97706"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.55"
            />
          </g>
        )}

        {/* 5. 체육관 트랙 저지 */}
        {outfit === "outfit-gym" && (
          <g>
            <line x1="60" y1="66" x2="60" y2="92" stroke="#FFFFFF" strokeWidth="2.2" />
            <rect x="43" y="75" width="34" height="4" fill="#FFFFFF" opacity="0.32" />
          </g>
        )}

        {/* 6. 스타라이트 망토 브로치 */}
        {outfit === "outfit-cape" && (
          <g>
            <path d="M52 66 Q60 72 68 66" fill="#FFFFFF" stroke={INK} strokeWidth="1.2" />
            <circle cx="60" cy="71" r="4" fill="#FACC15" stroke="#854D0E" strokeWidth="1.3" />
          </g>
        )}
      </g>

      {/* 목 & 귀 */}
      <rect x="56" y="60" width="8" height="7" rx="3" fill="#F6C5A2" />
      <circle cx="38" cy="49" r="4.5" fill={`url(#${skinGradId})`} stroke={INK} strokeWidth="1.5" />
      <circle cx="82" cy="49" r="4.5" fill={`url(#${skinGradId})`} stroke={INK} strokeWidth="1.5" />

      {/* 얼굴 */}
      <ellipse
        cx="60"
        cy="47"
        rx="21.5"
        ry="20"
        fill={`url(#${skinGradId})`}
        stroke={INK}
        strokeWidth="1.6"
      />

      {/* 눈썹 */}
      <path
        d="M47 41.5 Q50.5 39.8 54 41.2 M66 41.2 Q69.5 39.8 73 41.5"
        fill="none"
        stroke={hairColor}
        strokeWidth="1.7"
        strokeLinecap="round"
      />

      {/* 매력적인 대형 글로시 치비 눈 */}
      <g>
        {/* 왼쪽 눈 */}
        <ellipse cx="50.5" cy="48.5" rx="3.9" ry="4.7" fill={`url(#${eyeGradId})`} />
        <path d="M46 45.2 Q50.5 42.5 55 45.4" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <circle cx="49" cy="46.8" r="1.5" fill="#FFFFFF" />
        <circle cx="52" cy="50.2" r="0.8" fill="#E0E7FF" />

        {/* 오른쪽 눈 */}
        <ellipse cx="69.5" cy="48.5" rx="3.9" ry="4.7" fill={`url(#${eyeGradId})`} />
        <path d="M65 45.4 Q69.5 42.5 74 45.2" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        <circle cx="68" cy="46.8" r="1.5" fill="#FFFFFF" />
        <circle cx="71" cy="50.2" r="0.8" fill="#E0E7FF" />
      </g>

      {/* 소프트 볼터치 & 밝은 미소 */}
      <ellipse cx="43.5" cy="53.5" rx="4.2" ry="2.2" fill="#FB7185" opacity="0.45" />
      <ellipse cx="76.5" cy="53.5" rx="4.2" ry="2.2" fill="#FB7185" opacity="0.45" />
      <path
        d="M56.5 55.5 Q60 59.2 63.5 55.5"
        fill="none"
        stroke="#88392B"
        strokeWidth="1.7"
        strokeLinecap="round"
      />

      {/* 앞머리 & 옆머리 (얼굴선을 예쁘게 감싸는 레이어) */}
      <g>
        {hairStyle === "hair-short" ? (
          <path
            d="M37 47 C37 29, 49 23, 60 23 C73 23, 83 30, 83 46 C79 39, 73 35, 67 37 C63 33, 55 34, 49 41 C45 36, 41 40, 37 47 Z"
            fill={hairColor}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        ) : hairStyle === "hair-fluffy" ? (
          <path
            d="M36 48 C35 28, 48 22, 60 22 C72 22, 85 28, 84 48 C81 40, 76 38, 71 42 C67 35, 62 35, 60 41 C58 35, 53 35, 49 42 C44 38, 39 40, 36 48 Z"
            fill={hairColor}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M37 49 C37 29, 48 23, 60 23 C72 23, 83 29, 83 49 C80 41, 75 37, 70 40 C66 34, 62 34, 60 39 C58 34, 54 34, 50 40 C45 37, 40 41, 37 49 Z"
            fill={hairColor}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}
        {/* 머리카락 실키 광택 리본 */}
        <path
          d="M46 31 Q54 27 62 29 M67 30 Q72 31 75 34"
          fill="none"
          stroke="rgba(255,255,255,0.34)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* 안경 / 얼굴 포인트 */}
      {equipped.eyewear === "eye-glasses" && (
        <g>
          <circle cx="50.5" cy="48.5" r="7.2" fill="rgba(224,231,255,0.22)" stroke="#6366F1" strokeWidth="1.8" />
          <circle cx="69.5" cy="48.5" r="7.2" fill="rgba(224,231,255,0.22)" stroke="#6366F1" strokeWidth="1.8" />
          <path d="M57.7 48.2 Q60 47 62.3 48.2" fill="none" stroke="#6366F1" strokeWidth="1.8" />
          <line x1="46.5" y1="45" x2="49" y2="43.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="65.5" y1="45" x2="68" y2="43.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {equipped.eyewear === "eye-sunglasses" && (
        <g>
          <rect x="41.5" y="43" width="16.5" height="10.5" rx="4" fill="rgba(15,23,42,0.88)" stroke="#334155" strokeWidth="1.4" />
          <rect x="62" y="43" width="16.5" height="10.5" rx="4" fill="rgba(15,23,42,0.88)" stroke="#334155" strokeWidth="1.4" />
          <line x1="58" y1="47" x2="62" y2="47" stroke="#0F172A" strokeWidth="2.2" />
          <line x1="45" y1="50.5" x2="49.5" y2="45.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="65.5" y1="50.5" x2="70" y2="45.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {equipped.eyewear === "eye-blush-star" && (
        <g fill="#FACC15" stroke="#B45309" strokeWidth="0.7">
          <polygon points="43,51 44.2,53.2 46.5,53.5 44.8,55 45.2,57.2 43,56 40.8,57.2 41.2,55 39.5,53.5 41.8,53.2" />
          <polygon points="77,51 78.2,53.2 80.5,53.5 78.8,55 79.2,57.2 77,56 74.8,57.2 75.2,55 73.5,53.5 75.8,53.2" />
        </g>
      )}

      {/* 모자 / 헤드웨어 (6종) */}
      {equipped.hat === "hat-beret" && (
        <g>
          <path
            d="M36 33 C36 16, 62 12, 82 22 C87 26, 86 34, 78 35 C66 32, 48 31, 36 33 Z"
            fill="#BE123C"
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M58 17 L61 12" stroke="#881337" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M44 24 Q58 19 72 23" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {equipped.hat === "hat-headset" && (
        <g>
          <path d="M35 45 C35 19, 85 19, 85 45" fill="none" stroke="#1E293B" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M37 44 C37 22, 83 22, 83 44" fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="30" y="40" width="8.5" height="16" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
          <rect x="81.5" y="40" width="8.5" height="16" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
        </g>
      )}
      {equipped.hat === "hat-bunny" && (
        <g>
          {/* 토끼 귀 */}
          <ellipse cx="47" cy="14" rx="5.5" ry="13" transform="rotate(-10 47 14)" fill="#FFF1F2" stroke={INK} strokeWidth="1.6" />
          <ellipse cx="47" cy="15" rx="2.7" ry="8" transform="rotate(-10 47 15)" fill="#F9A8D4" />
          <ellipse cx="73" cy="14" rx="5.5" ry="13" transform="rotate(10 73 14)" fill="#FFF1F2" stroke={INK} strokeWidth="1.6" />
          <ellipse cx="73" cy="15" rx="2.7" ry="8" transform="rotate(10 73 15)" fill="#F9A8D4" />
          {/* 비니 밴드 */}
          <path d="M37 31 Q60 18 83 31 Q60 27 37 31 Z" fill="#FFF1F2" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      )}
      {equipped.hat === "hat-cat-ears" && (
        <g>
          <path d="M39 32 Q60 18 81 32" fill="none" stroke="#DB2777" strokeWidth="3" strokeLinecap="round" />
          <polygon points="38,31 42,14 53,26" fill="#F472B6" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="41.5,28 43.5,18.5 50,26" fill="#FBCFE8" />
          <polygon points="82,31 78,14 67,26" fill="#F472B6" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="78.5,28 76.5,18.5 70,26" fill="#FBCFE8" />
        </g>
      )}
      {equipped.hat === "hat-cap" && (
        <g>
          <path d="M37 32 Q60 12 83 32 Z" fill="#2563EB" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="33" y="29" width="56" height="6" rx="3" fill="#1D4ED8" stroke={INK} strokeWidth="1.6" />
          <circle cx="60" cy="24.5" r="3.4" fill="#FFFFFF" />
          <circle cx="60" cy="24.5" r="1.5" fill="#FACC15" />
        </g>
      )}
      {equipped.hat === "hat-crown" && (
        <g>
          <polygon
            points="43,26 46,12 53,20 60,9 67,20 74,12 77,26"
            fill={`url(#${crownGradId})`}
            stroke="#854D0E"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="43" y="24" width="34" height="4.2" rx="2" fill="#EAB308" stroke="#854D0E" strokeWidth="1.4" />
          <circle cx="60" cy="20" r="2.2" fill="#EF4444" />
          <circle cx="50" cy="21.5" r="1.7" fill="#10B981" />
          <circle cx="70" cy="21.5" r="1.7" fill="#3B82F6" />
        </g>
      )}

      {/* 반려 펫 (4종) */}
      {equipped.pet === "pet-sprout" && (
        <g transform="translate(86, 73)">
          <ellipse cx="12" cy="27" rx="9" ry="2.8" fill="rgba(15,23,42,0.14)" />
          <ellipse cx="12" cy="17" rx="10.5" ry="9.5" fill="#86EFAC" stroke="#14532D" strokeWidth="1.5" />
          <ellipse cx="9" cy="13" rx="3" ry="1.8" fill="rgba(255,255,255,0.58)" />
          <path d="M12 8 C10 1, 3 0, 2 5 C5 7, 9 8, 12 8 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.2" />
          <path d="M12 8 C14 1, 21 0, 22 5 C19 7, 15 8, 12 8 Z" fill="#16A34A" stroke="#14532D" strokeWidth="1.2" />
          <circle cx="9" cy="17.5" r="1.4" fill="#14532D" />
          <circle cx="15" cy="17.5" r="1.4" fill="#14532D" />
          <path d="M10.5 19.8 Q12 21.4 13.5 19.8" fill="none" stroke="#14532D" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}
      {equipped.pet === "pet-shiba" && (
        <g transform="translate(85, 72)">
          <ellipse cx="13" cy="28" rx="9.5" ry="2.8" fill="rgba(15,23,42,0.14)" />
          <polygon points="6,12 4,3 11,8" fill="#F59E0B" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="20,12 22,3 15,8" fill="#F59E0B" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="13" cy="18" rx="11" ry="9.5" fill="#F59E0B" stroke={INK} strokeWidth="1.5" />
          <ellipse cx="13" cy="21" rx="7.5" ry="5.5" fill="#FFFBEB" />
          <circle cx="9.5" cy="17" r="1.4" fill={INK} />
          <circle cx="16.5" cy="17" r="1.4" fill={INK} />
          <ellipse cx="13" cy="19.5" rx="1.7" ry="1.2" fill={INK} />
        </g>
      )}
      {equipped.pet === "pet-cat" && (
        <g transform="translate(85, 72)">
          <ellipse cx="13" cy="28" rx="9" ry="2.8" fill="rgba(15,23,42,0.14)" />
          <polygon points="5,13 5,4 11,9" fill="#FB923C" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="21,13 21,4 15,9" fill="#FB923C" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="13" cy="18" rx="10.5" ry="9" fill="#FDBA74" stroke={INK} strokeWidth="1.5" />
          <line x1="13" y1="10" x2="13" y2="13" stroke="#C2410C" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9.5" cy="17.5" r="1.4" fill={INK} />
          <circle cx="16.5" cy="17.5" r="1.4" fill={INK} />
          <circle cx="13" cy="20" r="1.2" fill="#F43F5E" />
        </g>
      )}
      {equipped.pet === "pet-drone" && (
        <g transform="translate(86, 62)">
          <ellipse cx="12" cy="36" rx="7" ry="2.2" fill="rgba(56,189,248,0.22)" />
          <rect x="2" y="10" width="20" height="14" rx="7" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
          <rect x="5.5" y="14" width="13" height="6" rx="3" fill="#1E293B" />
          <circle cx="9.5" cy="17" r="1.5" fill="#38BDF8" />
          <circle cx="14.5" cy="17" r="1.5" fill="#38BDF8" />
          <line x1="12" y1="10" x2="12" y2="5" stroke="#38BDF8" strokeWidth="1.6" />
          <circle cx="12" cy="4.5" r="2" fill="#38BDF8" />
        </g>
      )}
    </svg>
  );
}
