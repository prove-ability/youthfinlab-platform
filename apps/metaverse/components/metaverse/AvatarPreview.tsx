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
  closeUp?: boolean;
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

// Keep the temples fixed under every hairstyle. Only the cheeks and jaw vary.
const contours = {
  classic: { width: 21, jaw: 17, chin: 8, bottom: 67 },
  round: { width: 22.8, jaw: 20, chin: 10, bottom: 65.5 },
  heart: { width: 21, jaw: 12, chin: 3, bottom: 68 },
  square: { width: 21.6, jaw: 21, chin: 16, bottom: 67 },
  long: { width: 19, jaw: 15, chin: 7, bottom: 70 },
};

// The SVG and the animated canvas share these dimensions. Pivot the head and
// all headwear at the collar, and lengthen the legs without moving the soles.
const proportions = {
  child: { head: 0.91, shoulders: 0.69, leg: 0, collar: 64, torso: 0.86 },
  teen: { head: 0.79, shoulders: 0.73, leg: 6, collar: 65, torso: 0.97 },
  young: { head: 0.68, shoulders: 0.78, leg: 12, collar: 66, torso: 1.04 },
  mature: { head: 0.62, shoulders: 0.89, leg: 14, collar: 68, torso: 1.12 },
  robot: { head: 1, shoulders: 1, leg: 0, collar: 65, torso: 1 },
};

function eye({ age, eyes, eyeColor, gender }: Look, side: number) {
  const x = 60 + side * 9.5;
  const lashes = gender === "female";
  if (eyes === "smile") {
    const arch = `M${x - 4} 50q4 ${lashes ? -7 : -5} 8 0`;
    return [path(arch, "none", INK, 3), path(arch, "none", eyeColor, 1.4)];
  }

  const cat = eyes === "cat";
  const sleepy = eyes === "sleepy";
  const puppy = eyes === "puppy";
  const cool = eyes === "cool";
  const y = sleepy ? 49.4 : cool ? 49 : 48.5;
  const openness = { child: 1.16, teen: 1.06, young: 0.95, mature: 0.8 }[age];
  const h = ((lashes ? 4.65 : 3.9) + (puppy ? 0.55 : 0)) * openness;
  const horizontal = (dx: number) => x + side * dx;
  let iris;
  if (cat) {
    iris = path(
      `M${horizontal(-5)} 50q${side * 3} -5.8 ${side * 10} -4q${-side * 2} 8.4 ${-side * 10} 4Z`,
      eyeColor,
      INK,
    );
  } else if (sleepy || cool) {
    iris = path(
      `M${horizontal(-4.3)} 48L${horizontal(4.3)} ${sleepy ? 48 : 45}` +
        `Q${horizontal(4)} 52 ${x} 52Q${horizontal(-4)} 52 ${horizontal(-4.3)} 48Z`,
      eyeColor,
      INK,
    );
  } else if (puppy) {
    iris = path(
      `M${horizontal(-4.7)} 47C${horizontal(-4.7)} ${47 - h} ${horizontal(4.6)} ${47 - h} ${horizontal(4.7)} 50` +
        `C${horizontal(4.6)} ${49 + h} ${horizontal(-4.7)} ${50 + h} ${horizontal(-4.7)} 47Z`,
      eyeColor,
      INK,
    );
  } else {
    iris = oval(x, y, (eyes === "round" ? 3.8 : 4.4) + (age === "child" ? 0.6 : 0), h, eyeColor, INK);
  }
  const pupilWidth = cat ? 1.1 : puppy ? 3.2 : 2.4;
  const pupilHeight = sleepy ? 1.5 : cool ? 1.85 : cat ? 2.65 : h * 0.68;
  const result = [iris, oval(x, y, pupilWidth, pupilHeight, "#180F23")];
  if (eyes === "heart") {
    result.push(path(`M${x} 51.4c-7-4.2-2-7.7 0-4.9c2-2.8 7 0.7 0 4.9Z`, "#FF657F", "#FFDADA", 0.5));
  } else if (eyes === "sparkle") {
    result.push(path(`M${x} 44.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z`, "#FFFFFF"));
  } else {
    const r = sleepy || cool ? 0.78 : (puppy ? 1.6 : 1.25) * openness;
    result.push(oval(x - 1.2, sleepy || cool ? 49 : 47, r, r, "#FFFFFF"));
  }
  if (!sleepy && !cool) result.push(oval(x + 1.7, 50.5, 0.7, 0.7, "#FFFFFF"));
  const lid = sleepy ? 48 : cat || cool ? 45.7 : puppy ? 48.5 : 46.5;
  if (lashes || cat) {
    result.push(path(`M${x + side * 3} ${lid}l${side * 2.6} -1.4`, "none", INK, 1.5));
  }
  if (sleepy || cool) {
    result.push(path(`M${x - side * 4.5} 48l${side * 9} ${sleepy ? 0 : -3}`, "none", INK, 2));
  }
  return result;
}

function portrait(look: Look, hat?: string) {
  const { gender, age, hair, hairColor, tips, skin, eyes } = look;
  const male = gender === "male";
  const child = age === "child";
  const mature = age === "mature";
  const { width, jaw, chin } = contours[look.face];
  const bottom = contours[look.face].bottom + { child: -2.5, teen: -1, young: 0, mature: 2.5 }[age];
  const w = width + (male ? 0.7 : 0) + (child ? 1.1 : 0);
  const j = jaw + (male ? 1.5 : 0) + (child ? 2 : mature ? 1.5 : 0);
  const c = chin + (male ? 2 : 0) + (mature ? 2.6 : 0);
  const jawline = `M${60 - w} 47C${60 - j} ${bottom - 6} ${60 - c} ${bottom} 60 ${bottom}C${60 + c} ${bottom} ${60 + j} ${bottom - 6} ${60 + w} 47`;
  const angled = eyes === "cool" || eyes === "cat";
  const brow = male ? 42 : 41;
  const blush = child ? "#FF627A77" : mature ? "#C94B4A2A" : male ? "#F2535332" : "#FB53645F";
  const browLine = mature
    ? "M44 43Q47 40 55 44M65 44Q73 40 76 43"
    : `M46 ${brow}Q50 ${brow - (male ? 1 : 3)} 54 ${brow + (angled ? 2 : 0)}M66 ${brow + (angled ? 2 : 0)}Q70 ${brow - (male ? 1 : 3)} 74 ${brow}`;
  const face = [
    oval(60 - w, 49, 4, 4.5, skin, INK),
    oval(60 + w, 49, 4, 4.5, skin, INK),
    path(jawline + `C82 20 38 20 ${60 - w} 47Z`, skin, INK),
    path(jawline + `Q${60 + j - 2} ${bottom - 3} 60 ${bottom - 3}Q${60 - j + 2} ${bottom - 3} ${60 - w} 47Z`, "#722c3925"),
    path(browLine, "none", hairColor, (male ? 2.35 : 1.3) + (mature ? 0.5 : 0)),
    oval(46, 54.5, child ? 4.3 : 3.5, 2.1, blush),
    oval(74, 54.5, child ? 4.3 : 3.5, 2.1, blush),
    path(mature ? "M55 58Q60 61 65 57" : male ? "M56 56Q60 59 64 56" : "M56.5 56Q60 60 63.5 56", "none", "#692139", 1.6),
    ...eye(look, -1),
    ...eye(look, 1),
  ];
  if (mature) {
    face.push(
      path("M60 51L58.8 54Q60 55.3 61.5 54.3", "none", "#74353B88", 1.1),
      path("M45 51Q47 53 50 53M70 53Q73 53 75 51", "none", "#70384055", 1),
      path("M56 61Q60 62 63 60.5", "none", "#FFFFFF4B", 1.1),
    );
  }
  face.push(
    path(bangs(hair), hairColor, INK),
    path("M45 30Q54 25 64 28M70 29L75 32", "none", tips, 2.5),
    path("M46 29Q51 26 58 26", "none", "#FFFFFF54", 1.7),
  );
  if (!male && !hat && ["buns", "sleek", "bob", "twins"].includes(hair)) {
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
  const [cut, primary, trim, pants, design] = getAvatarCostume(robot ? "char-robot" : look.costume);
  const fabric = cut === "overalls" ? trim : primary;
  const gold = "#FFBE50";
  const broadShoulders = look.gender === "male" && !robot;
  const jacket = [
    path(
      broadShoulders
        ? "M39 74Q39 64 53 64H67Q81 64 81 74L79 86Q78 93 67 93H53Q42 93 41 86Z"
        : "M41 77Q41 65 53 65H67Q79 65 79 77V82Q79 93 67 93H53Q41 93 41 82Z",
      fabric,
      INK,
    ),
  ];
  let shoes = CREAM;
  if (cut === "overalls") {
    jacket.push(
      path("M47 68H51V74H69V68H73V81H78Q78 92 67 92H53Q42 92 42 81H47Z", primary),
      oval(49, 75, 1.5, 1.5, gold),
      oval(71, 75, 1.5, 1.5, gold),
    );
  }
  if (cut === "hoodie") {
    const band = design === "starlight" ? "#C2ADFF" : design === "sling" ? CREAM : trim;
    jacket.push(
      path("M47 67Q60 73 73 67", "none", design === "sling" ? CREAM : trim, 3),
      path("M46 90H74", "none", band, 2.6),
    );
  }
  switch (design) {
    case "academy":
      shoes = "#202C43";
      jacket.push(
        path("M52 66L60 81L68 66Z", CREAM),
        path("M58 69H62L63 78L60 82L57 78Z", trim),
        path("M48 69L53 73L51 75L58 82M72 69L67 73L69 75L62 82", "none", "#5776A4", 1.5),
      );
      for (const x of [54, 66]) {
        jacket.push(oval(x, 83, 1.45, 1.45, gold), oval(x, 88, 1.45, 1.45, gold));
      }
      break;
    case "bow":
      shoes = trim;
      jacket.push(
        path("M47 82H73L80 93Q60 98 40 93Z", primary, INK),
        path("M47 82H73", "none", trim, 2.8),
        path("M44 91Q60 94 76 91", "none", CREAM, 1.8),
        path("M47 67Q60 72 73 67Q73 80 60 74Q47 80 47 67Z", CREAM),
        path("M60 74Q47 66 51 78Q55 78 60 75Q65 78 69 78Q73 66 60 74Z", trim),
        path("M57 79L60 74L63 79", "none", trim, 2.2),
        oval(60, 74, 1.7, 1.7, gold),
      );
      break;
    case "sailor":
      jacket.push(
        path("M45 69L60 82L75 69L69 66H51Z", CREAM),
        path("M48 68L60 78L72 68", "none", primary, 1.7),
        path("M47 89H73", "none", CREAM, 2.5),
        path("M50 70L60 76L70 70L63 78L67 86L60 81L53 86L57 78Z", trim),
        oval(60, 78, 2.2, 2.2, "#FF876B"),
      );
      break;
    case "biker":
      shoes = primary;
      jacket.push(
        path("M49 67L56 79L61 74L65 80L72 67Z", trim),
        path("M47 69L50 77L55 75L58 82L62 74L53 69Z", "#59516F"),
        path("M71 69L52 88", "none", "#E4ECFA", 1.8),
        path("M45 87H75", "none", "#202C43", 4.2),
        path("M52 85H59V89H52Z", "none", "#E4ECFA", 1.6),
        oval(52, 73, 1.1, 1.1, CREAM),
      );
      break;
    case "college":
      jacket.push(
        path("M60 67V92M45 89H75", "none", trim, 2.4),
        path("M68 79V72H73M68 75H72", "none", CREAM, 1.9),
        ...[72, 79, 86].map((y) => oval(60, y, 1.2, 1.2, gold)),
      );
      break;
    case "track":
      jacket.push(
        path("M43 74L60 84L77 74M46 90H74", "none", trim, 3.2),
        path("M44 70L60 80L76 70", "none", CREAM, 3.2),
        path("M60 66V78", "none", trim, 1.7),
        oval(60, 73, 1, 1.6, "#E4ECFA"),
      );
      break;
    case "basketball":
      shoes = primary;
      jacket.push(
        path("M45 71L48 76L51 67M75 71L72 76L69 67M46 89H74", "none", trim, 3),
        path("M55 73H65L58 85", "none", trim, 5.2),
        path("M55 73H65L58 85", "none", CREAM, 3),
      );
      break;
    case "starlight":
      shoes = "#C2ADFF";
      jacket.push(
        path("M48 87L52 82H68L72 87Z", "#AB8BFF", trim, 1),
        path("M51 70V77M69 70V77", "none", CREAM, 1.7),
        path("M60 69L62 73L67 74L63 77L64 81L60 79L56 81L57 77L53 74L58 73Z", "#FFDA56", trim, 1),
      );
      break;
    case "sling":
      jacket.push(
        path("M60 68V90", "none", CREAM, 1.8),
        path("M49 67L77 87", "none", trim, 4.2),
        path("M60 74L73 80Q76 82 73 87Q71 91 67 89L55 83Q52 81 55 76Q57 73 60 74Z", trim),
        path("M58 78L71 84", "none", CREAM, 1.5),
        oval(68, 84, 1, 1.4, gold),
      );
      break;
    case "bolt":
      shoes = primary;
      jacket.push(
        path("M42 74L48 81L46 87M78 74L72 81L74 87", "none", trim, 3),
        path("M48 87L52 82H68L72 87Z", "#C81D38"),
        path("M60 70L54 79H60L57 86L68 75H62L66 70Z", "#FFDA56", trim, 1.2),
      );
      break;
    case "daisy":
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        jacket.push(oval(60 + Math.cos(a) * 3.7, 82 + Math.sin(a) * 3.7, 2.4, 2.4, CREAM));
      }
      jacket.push(oval(60, 82, 2.25, 2.25, "#FFDA56", pants));
      break;
    case "trail":
      shoes = "#703A2D";
      jacket.push(
        path("M54 77H67V87H54Z", pants),
        path("M54 79H67", "none", trim, 1.5),
        oval(64, 82, 1, 1, gold),
        path("M48 77L50 84", "none", "#FFDA56", 2.2),
        path("M45 83H52V88H45ZM68 83H75V88H68Z", pants),
      );
      break;
    case "robot":
      jacket.push(
        path("M49 73H71V85H49Z", "#202C43"),
        path("M55 76V82M60 76V82M65 76V82", "none", MINT, 2.5),
      );
      break;
  }
  if (!robot) jacket.unshift(oval(60, 64, 5.5, 5, look.skin, INK));
  const fit = proportions[robot ? "robot" : look.age];
  return {
    // The original jacket starts at 65, forty units above the soles at 105.
    proportions: { ...fit, neck: 105 - (40 + fit.leg) * fit.torso },
    pants,
    sleeve: design === "college" ? CREAM : design === "basketball" ? trim : fabric,
    skin: robot ? "#E1F0FF" : look.skin,
    shoes,
    back: robot ? [] : backHair(look, equipped.hat),
    jacket,
    front: robot ? robotFace(equipped.hat) : portrait(look, equipped.hat),
  };
}

export function AvatarPreview({
  color,
  equipped = {},
  size = 64,
  closeUp = false,
  className = "",
}: AvatarPreviewProps) {
  const crownGradId = useId();
  const avatar = getAvatarIllustration(equipped);
  const { head, shoulders, leg, collar, torso, neck } = avatar.proportions;
  const headTransform = `translate(60 ${neck}) scale(${head}) translate(-60 ${-collar})`;
  return (
    <svg
      width={size}
      height={size}
      viewBox={closeUp
        ? `${60 - 39 * head} ${neck - (collar + 4) * head} ${78 * head} ${78 * head}`
        : "0 0 120 120"}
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
      <g transform={headTransform}>
        {avatar.back.map((item, i) => (
          <path key={i} {...item} />
        ))}
      </g>
      <g transform={`translate(60 105) scale(${shoulders} ${torso}) translate(-60 ${-105 - leg})`}>
        {[-1, 1].map((side) => (
          <g key={side} transform={`translate(60 0) scale(${side} 1)`} stroke={INK} strokeWidth="1.5">
            <rect x="4" y="90" width="9" height={12 + leg} rx="4.2" fill={avatar.pants} />
            <rect x="2" y={96 + leg} width="14" height="9" rx="3" fill={avatar.shoes} />
            <path d={`M4 ${102 + leg}H14`} stroke={color} strokeWidth="2.2" />
            <path d="M18 71Q27 77 25 86" fill="none" strokeWidth="10" />
            <path d="M18 71Q27 77 25 86" fill="none" stroke={avatar.sleeve} strokeWidth="7.5" />
            <circle cx="25" cy="87" r="4.2" fill={avatar.skin} />
          </g>
        ))}
        {avatar.jacket.map((item, i) => (
          <path key={i} {...item} />
        ))}
      </g>
      <g transform={headTransform}>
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
      </g>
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
