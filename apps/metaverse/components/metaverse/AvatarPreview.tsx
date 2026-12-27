"use client";

import { useId } from "react";
import {
  resolveAvatarAppearance,
  resolveAvatarCharacterId,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import { getAvatarCostume } from "@/lib/avatar/costume";

interface AvatarPreviewProps {
  color: string;
  equipped?: EquippedCosmetics;
  size?: number;
  className?: string;
}

const INK = "#2A2135";
const CREAM = "#FFF6DF";
const MINT = "#67FFDF";

function path(d: string, fill: string, stroke = "none", strokeWidth = 1.5) {
  return { d, fill, stroke, strokeWidth };
}

function oval(x: number, y: number, rx: number, ry: number, fill: string, stroke = "none") {
  return path(
    `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`,
    fill,
    stroke,
  );
}

type Look = ReturnType<typeof resolveAvatarAppearance>;

function backHair({ hair, hairColor }: Look, hat?: string) {
  const back = [oval(60, 44, 25, 23, hairColor, INK)];
  if (hair === "waves" || hair === "sleek" || hair === "bob") {
    const shape = {
      waves:
        "M34 42Q38 18 60 21Q82 18 86 42C85 55 97 61 89 69Q96 92 76 87L44 87Q24 92 31 69C23 61 35 55 34 42Z",
      sleek: "M34 44Q36 20 60 21Q84 20 86 44L89 83Q60 90 31 83Z",
      bob: "M34 43Q36 20 60 21Q84 20 86 43Q93 74 77 73H43Q27 74 34 43Z",
    };
    return [path(shape[hair], hairColor, INK)];
  }
  if (hair === "buns" || hair === "twins") {
    const y = hair === "twins" ? 48 : hat ? 42 : 28;
    for (const s of [-1, 1]) {
      if (hair === "twins") {
        back.unshift(oval(60 + s * 29, 64, 8, 15, hairColor, INK));
      }
      back.unshift(oval(60 + s * 23, y, 10, 10, hairColor, INK));
      back.push(oval(60 + s * 26, y + 7, 4, 2.2, "#76F0B1", "#087552"));
    }
  } else if (hair === "pony") {
    back.unshift(
      oval(85, hat ? 56 : 45, 12, 22, hairColor, INK),
      oval(81, hat ? 42 : 31, 6, 4, "#FF704D", INK),
    );
  }
  return back;
}

function bangs(hair: Look["hair"]) {
  switch (hair) {
    case "bob":
    case "sleek":
      return "M37 59C27 10 91 7 83 59L78 38Q73 41 68 38L66 33L65 39H55L54 34L52 39Q46 41 42 38Z";
    case "curls":
      return "M37 46Q26 38 35 31Q36 22 44 23Q50 16 58 21Q65 15 72 22Q83 20 85 31Q95 38 83 46Q80 38 74 41Q71 36 64 40Q57 36 53 41Q45 37 42 42Z";
    case "crop":
      return "M36 46C33 13 87 13 84 46L76 35L70 37L69 33L66 37H53L50 33L48 37L42 35Z";
    case "part":
      return "M36 48C29 28 47 16 60 23C73 16 91 28 84 48Q77 39 69 39L73 37Q64 38 60 30Q56 38 47 37L51 39Q43 39 36 48Z";
    case "waves":
      return "M37 57C28 31 40 22 54 23C75 14 91 32 83 58Q81 40 70 40L73 38Q61 38 54 31Q51 37 44 40L46 40Z";
    default:
      return "M37 49C32 27 50 16 66 23Q89 22 83 48Q79 38 72 37L75 40Q68 39 66 32Q60 39 47 39L51 36Q42 38 37 49Z";
  }
}

function portrait(look: Look, hat?: string) {
  const { gender, hair, hairColor, tips, skin, eyes, eyeColor } = look;
  const lashes = gender === "female";
  const face = [
    oval(38, 49, 4, 4.5, skin, INK),
    oval(82, 49, 4, 4.5, skin, INK),
    oval(60, 47, 22, 20.5, skin, INK),
    path("M39 49Q42 63 60 64Q78 63 81 49Q80 66 60 67Q40 66 39 49Z", "#722c3925"),
    path("M47 41Q50 39 54 41M66 41Q70 39 73 41", "none", hairColor, lashes ? 1.5 : 2.2),
    oval(45, 54, 4, 2.3, "#FB536457"),
    oval(75, 54, 4, 2.3, "#FB536457"),
    path("M56.5 56Q60 60 63.5 56", "none", "#692139", 1.8),
  ];
  for (const side of [-1, 1]) {
    const x = 60 + side * 9.5;
    if (eyes === "smile") {
      const arch = `M${x - 4} 50q4-7 8 0`;
      face.push(path(arch, "none", INK, 3), path(arch, "none", eyeColor, 1.4));
    } else {
      const h = eyes === "cool" ? 3.3 : lashes ? 4.7 : 4.1;
      face.push(
        oval(x, 48.5, 3.7, h, eyeColor, INK),
        oval(x, 47.8, 2.4, h * 0.65, "#180F23"),
        eyes === "sparkle"
          ? path(`M${x} 44.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z`, "#FFFFFF")
          : oval(x - 1.2, 47.1, 1.35, 1.35, "#FFFFFF"),
        oval(x + 1.4, 50.3, 0.7, 0.7, "#FFFFFF"),
      );
      if (eyes === "cool") {
        face.push(path(`M${x - side * 4} 46l${side * 8} -2`, "none", INK, 2));
      }
    }
    if (lashes && eyes !== "smile") {
      face.push(path(`M${x + side * 3} 46.5l${side * 2} -1`, "none", INK, 1.4));
    }
  }
  face.push(
    path(bangs(hair), hairColor, INK),
    path("M45 30Q54 25 64 28M70 29L75 32", "none", tips, 2.5),
    path("M46 29Q51 26 58 26", "none", "#FFFFFF54", 1.7),
  );
  if (!hat && ["buns", "sleek", "bob", "twins"].includes(hair)) {
    face.push(
      path("M72 32L78 36", "none", "#FFB427", 2),
      path("M72 35L76 38", "none", "#FFF1AC", 1.6),
    );
  }
  return face;
}

function robotFace(hat?: string) {
  const face = [
    oval(36, 49, 4, 7, MINT, INK),
    oval(84, 49, 4, 7, MINT, INK),
    path("M36 42Q36 25 52 25H68Q84 25 84 42V51Q84 66 68 66H52Q36 66 36 51Z", "#E1F0FF", INK),
    path("M39 45Q39 33 51 33H69Q81 33 81 45V52Q81 62 69 62H51Q39 62 39 52Z", "#091632", "#315577"),
    oval(51, 48, 2.4, 4.2, MINT),
    oval(69, 48, 2.4, 4.2, MINT),
    path("M57 54Q60 57 63 54", "none", MINT),
  ];
  if (!hat) face.push(path("M70 24L74 16", "none", "#315577", 2.3), oval(74, 16, 3, 3, MINT, INK));
  return face;
}

/** Shared 120-unit vector layers for the SVG preview and the animated canvas fallback. */
export function getAvatarIllustration(equipped: EquippedCosmetics) {
  const look = resolveAvatarAppearance(equipped);
  const robot = resolveAvatarCharacterId(equipped) === "char-robot";
  const [cut, primary, trim, pants] = getAvatarCostume(robot ? "char-robot" : look.costume);
  const fabric = cut === "overalls" ? trim : primary;
  const jacket = [
    path("M41 77Q41 65 53 65H67Q79 65 79 77V82Q79 93 67 93H53Q41 93 41 82Z", fabric, INK),
  ];
  switch (cut) {
    case "blazer":
      jacket.push(
        path("M52 66L60 81L68 66Z", CREAM),
        path("M58 69H62L63 80L60 84L57 80Z", trim),
        oval(60, 88, 1.6, 1.6, "#FFBE50"),
      );
      break;
    case "varsity":
      jacket.push(
        path("M60 67V92M45 89H75", "none", trim, 2.4),
        path("M68 79V72H73M68 75H72", "none", CREAM, 1.9),
        ...[72, 79, 86].map((y) => oval(60, y, 1.2, 1.2, "#FFBE50")),
      );
      break;
    case "hoodie":
      jacket.push(
        path("M50 66Q60 73 70 66M46 90H74", "none", trim, 2.5),
        path("M55 70V78M65 70V78", "none", CREAM, 2),
        path("M48 87L52 81H68L72 87Z", trim),
      );
      break;
    case "overalls":
      jacket.push(
        path("M47 68H51V74H69V68H73V81H78Q78 92 67 92H53Q42 92 42 81H47Z", primary),
        oval(49, 75, 1.5, 1.5, "#FFBE50"),
        oval(71, 75, 1.5, 1.5, "#FFBE50"),
      );
      break;
    case "robot":
      jacket.push(
        path("M49 73H71V85H49Z", "#202C43"),
        path("M55 76V82M60 76V82M65 76V82", "none", MINT, 2.5),
      );
      break;
  }
  return {
    pants,
    sleeve: cut === "varsity" ? CREAM : fabric,
    skin: robot ? "#E1F0FF" : look.skin,
    shoes: cut === "blazer" ? INK : CREAM,
    back: robot ? [] : backHair(look, equipped.hat),
    front: [...jacket, ...(robot ? robotFace(equipped.hat) : portrait(look, equipped.hat))],
  };
}

export function AvatarPreview({
  color,
  equipped = {},
  size = 64,
  className = "",
}: AvatarPreviewProps) {
  const crownGradId = useId();
  const avatar = getAvatarIllustration(equipped);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={crownGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="60%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="108" rx="22" ry="5.5" fill="rgba(15,23,42,0.16)" />
      {avatar.back.map((item, i) => (
        <path key={i} {...item} />
      ))}
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(60 0) scale(${side} 1)`} stroke={INK} strokeWidth="1.5">
          <rect x="4" y="90" width="9" height="12" rx="4.2" fill={avatar.pants} />
          <rect x="2" y="96" width="14" height="9" rx="3" fill={avatar.shoes} />
          <path d="M4 102H14" stroke={color} strokeWidth="2.2" />
          <path d="M18 71Q27 77 25 86" fill="none" strokeWidth="10" />
          <path d="M18 71Q27 77 25 86" fill="none" stroke={avatar.sleeve} strokeWidth="7.5" />
          <circle cx="25" cy="87" r="4.2" fill={avatar.skin} />
        </g>
      ))}
      {avatar.front.map((item, i) => (
        <path key={i} {...item} />
      ))}

      {/* 안경 / 얼굴 포인트 */}
      {equipped.eyewear === "eye-glasses" && (
        <g>
          <circle cx="50.5" cy="48.5" r="7.2" fill="rgba(224,231,255,0.22)" stroke="#352849" strokeWidth="1.8" />
          <circle cx="69.5" cy="48.5" r="7.2" fill="rgba(224,231,255,0.22)" stroke="#352849" strokeWidth="1.8" />
          <path d="M57.7 48.2 Q60 47 62.3 48.2" fill="none" stroke="#352849" strokeWidth="1.8" />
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
          <path d="M35 33 C38 12 82 12 85 33 Q60 29 35 33 Z" fill="#FFF1F2" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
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
          <path d="M36 32 C38 8 82 8 84 32 Z" fill="#2563EB" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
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
