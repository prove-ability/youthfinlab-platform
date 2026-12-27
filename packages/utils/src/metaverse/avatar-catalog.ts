/**
 * @file 100% 무료 아바타 꾸미기 스튜디오 카탈로그 (헤어·의상·모자·안경·펫·컬러).
 * 모든 학생이 비용 부담 없이 매력적인 나만의 캠퍼스 캐릭터를 즉시 꾸밀 수 있습니다.
 */
import type { EquippedCosmetics } from "./types";

export interface FreeAvatarOption {
  id: string;
  name: string;
  slot: "character" | "hair" | "outfit" | "hat" | "eyewear" | "pet";
  tag: string;
  swatch: string;
  description: string;
  modelFile?: string;
}

/**
 * CC0 Kenney Mini Characters 2.0 기반 13종 리깅 3D 캐릭터 프리셋.
 * 스튜디오 미리보기·아바타 꾸미기·실시간 2D 캠퍼스 맵 3D 오버레이에서 동일 모델을 공유합니다.
 */
export const FREE_AVATAR_CHARACTERS: readonly FreeAvatarOption[] = [
  {
    id: "char-female-b",
    name: "하린",
    slot: "character",
    tag: "인기",
    swatch: "#1C8254",
    description: "산뜻한 컬러 매치가 돋보이는 캠퍼스 대표 캐릭터",
    modelFile: "character-female-b.gltf",
  },
  {
    id: "char-male-d",
    name: "민재",
    slot: "character",
    tag: "오피스",
    swatch: "#334155",
    description: "깔끔한 수트 감성의 스마트 연수·캠퍼스 룩",
    modelFile: "character-male-d.gltf",
  },
  {
    id: "char-female-c",
    name: "서연",
    slot: "character",
    tag: "트렌디",
    swatch: "#4F46E5",
    description: "세련된 포인트가 돋보이는 데일리 스타일",
    modelFile: "character-female-c.gltf",
  },
  {
    id: "char-male-a",
    name: "서준",
    slot: "character",
    tag: "스마트",
    swatch: "#2563EB",
    description: "안경 포인트가 매력적인 지적인 클래식 스타일",
    modelFile: "character-male-a.gltf",
  },
  {
    id: "char-female-d",
    name: "지민",
    slot: "character",
    tag: "액티브",
    swatch: "#F59E0B",
    description: "에너지 넘치는 밝은 무드의 캐릭터",
    modelFile: "character-female-d.gltf",
  },
  {
    id: "char-male-c",
    name: "지훈",
    slot: "character",
    tag: "아카데미",
    swatch: "#0EA5E9",
    description: "모자 포인트가 돋보이는 활동적인 아카데미 룩",
    modelFile: "character-male-c.gltf",
  },
  {
    id: "char-female-e",
    name: "채원",
    slot: "character",
    tag: "감성",
    swatch: "#D97706",
    description: "따뜻한 톤의 부드러운 데일리 스타일",
    modelFile: "character-female-e.gltf",
  },
  {
    id: "char-male-b",
    name: "도윤",
    slot: "character",
    tag: "스포티",
    swatch: "#10B981",
    description: "체육관 OX 퀴즈에 잘 어울리는 캐주얼 룩",
    modelFile: "character-male-b.gltf",
  },
  {
    id: "char-female-f",
    name: "수아",
    slot: "character",
    tag: "시크",
    swatch: "#7C3AED",
    description: "세련된 포인트가 매력적인 스튜디오 룩",
    modelFile: "character-female-f.gltf",
  },
  {
    id: "char-male-e",
    name: "현우",
    slot: "character",
    tag: "내추럴",
    swatch: "#0D9488",
    description: "편안하고 균형 잡힌 캠퍼스 룩",
    modelFile: "character-male-e.gltf",
  },
  {
    id: "char-male-f",
    name: "태현",
    slot: "character",
    tag: "어반",
    swatch: "#E11D48",
    description: "도회적인 감각의 아카데미 캐릭터",
    modelFile: "character-male-f.gltf",
  },
  {
    id: "char-female-a",
    name: "유나",
    slot: "character",
    tag: "캠퍼스",
    swatch: "#EC4899",
    description: "함께하는 포용적 캠퍼스 데일리 캐릭터",
    modelFile: "character-female-a.gltf",
  },
  {
    id: "char-robot",
    name: "핀봇",
    slot: "character",
    tag: "스페셜",
    swatch: "#5CC192",
    description: "핀플레이 시그니처 스마트 AI 로봇 아바타",
    modelFile: "character-robot.gltf",
  },
];

export const DEFAULT_AVATAR_CHARACTER_ID = "char-female-b";

const CHARACTER_MODEL_FILE_MAP = new Map<string, string>(
  FREE_AVATAR_CHARACTERS.map((c) => [c.id, c.modelFile ?? "character-female-b.gltf"]),
);

/**
 * 기존 hair/outfit 조합을 보유한 프로필도 끊김 없이 13종 3D 캐릭터 중 하나로 매핑합니다.
 */
export function resolveAvatarCharacterId(
  equipped?: EquippedCosmetics,
): string {
  if (equipped?.character && CHARACTER_MODEL_FILE_MAP.has(equipped.character)) {
    return equipped.character;
  }
  const seedKey = `${equipped?.hair ?? ""}|${equipped?.outfit ?? ""}`;
  if (seedKey === "|") return DEFAULT_AVATAR_CHARACTER_ID;

  const humanChars = FREE_AVATAR_CHARACTERS.filter((c) => c.id !== "char-robot");
  let hash = 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  return humanChars[hash % humanChars.length]?.id ?? DEFAULT_AVATAR_CHARACTER_ID;
}

export function getAvatarCharacterModelUrl(
  equipped?: EquippedCosmetics,
): string {
  const id = resolveAvatarCharacterId(equipped);
  const file =
    CHARACTER_MODEL_FILE_MAP.get(id) ?? "character-female-a.gltf";
  return `/models/characters/${file}`;
}

export const FREE_HAIR_COLORS: ReadonlyArray<{ id: string; name: string; hex: string }> = [
  { id: "espresso", name: "에스프레소 브라운", hex: "#3B2822" },
  { id: "obsidian", name: "미드나잇 블랙", hex: "#1F2433" },
  { id: "caramel", name: "밀크티 브라운", hex: "#8B5A3C" },
  { id: "ashblue", name: "애쉬 네이비", hex: "#364C72" },
  { id: "rosegold", name: "로즈 코랄", hex: "#C86D7C" },
  { id: "lavender", name: "라벤더 퍼플", hex: "#765FA8" },
  { id: "honey", name: "허니 블론드", hex: "#D6A856" },
  { id: "silver", name: "실버 그레이", hex: "#94A3B8" },
];

export const FREE_AVATAR_ACCENT_COLORS: ReadonlyArray<{
  id: string;
  name: string;
  hex: string;
}> = [
  { id: "forest", name: "유스핀 그린", hex: "#1C8254" },
  { id: "emerald", name: "유스핀 민트", hex: "#5CC192" },
  { id: "indigo", name: "캠퍼스 네이비", hex: "#4338CA" },
  { id: "violet", name: "로얄 바이올렛", hex: "#7C3AED" },
  { id: "coral", name: "피치 코랄", hex: "#F43F5E" },
  { id: "amber", name: "골드 앰버", hex: "#D97706" },
  { id: "teal", name: "오션 틸", hex: "#0D9488" },
  { id: "slate", name: "모던 차콜", hex: "#334155" },
];

export const FREE_AVATAR_HAIR_STYLES: readonly FreeAvatarOption[] = [
  {
    id: "hair-bob",
    name: "내추럴 시스루 단발",
    slot: "hair",
    tag: "인기",
    swatch: "#3B2822",
    description: "얼굴선을 부드럽게 감싸는 깔끔한 기본 단발",
  },
  {
    id: "hair-short",
    name: "캠퍼스 댄디 숏컷",
    slot: "hair",
    tag: "단정",
    swatch: "#1F2433",
    description: "가볍게 넘긴 앞머리가 매력적인 숏컷",
  },
  {
    id: "hair-long",
    name: "실키 웨이브 롱",
    slot: "hair",
    tag: "러블리",
    swatch: "#8B5A3C",
    description: "어깨 아래로 자연스럽게 흐르는 긴 웨이브 헤어",
  },
  {
    id: "hair-twintail",
    name: "리본 트윈테일",
    slot: "hair",
    tag: "큐티",
    swatch: "#C86D7C",
    description: "양옆으로 묶어 발랄한 느낌의 트윈테일",
  },
  {
    id: "hair-ponytail",
    name: "하이 포니테일",
    slot: "hair",
    tag: "스포티",
    swatch: "#364C72",
    description: "체육관 OX 퀴즈에 딱 어울리는 활동적인 묶음머리",
  },
  {
    id: "hair-fluffy",
    name: "소프트 볼륨 펌",
    slot: "hair",
    tag: "트렌디",
    swatch: "#765FA8",
    description: "풍성한 컬로 귀여움을 살린 볼륨 펌 스타일",
  },
];

export const FREE_AVATAR_OUTFITS: readonly FreeAvatarOption[] = [
  {
    id: "outfit-uniform",
    name: "유스핀 교복 블레이저",
    slot: "outfit",
    tag: "캠퍼스",
    swatch: "#1E3A5F",
    description: "네이비 블레이저와 넥타이가 돋보이는 명문 스쿨룩",
  },
  {
    id: "outfit-varsity",
    name: "캠퍼스 바시티 점퍼",
    slot: "outfit",
    tag: "인기",
    swatch: "#2563EB",
    description: "화이트 소매 배색이 멋진 야구 점퍼 스타일",
  },
  {
    id: "outfit-hoodie",
    name: "민트 시그니처 후드",
    slot: "outfit",
    tag: "캐주얼",
    swatch: "#10B981",
    description: "포근하고 세련된 유스핀랩 시그니처 후드티",
  },
  {
    id: "outfit-knit",
    name: "크림 케이블 니트",
    slot: "outfit",
    tag: "감성",
    swatch: "#F59E0B",
    description: "셔츠 레이어드 카라가 돋보이는 따뜻한 니트",
  },
  {
    id: "outfit-gym",
    name: "체육관 트랙 저지",
    slot: "outfit",
    tag: "스포츠",
    swatch: "#0EA5E9",
    description: "OX 퀴즈 체육관에서 가장 잘 어울리는 트레이닝 저지",
  },
  {
    id: "outfit-cape",
    name: "스타라이트 망토",
    slot: "outfit",
    tag: "스페셜",
    swatch: "#7C3AED",
    description: "밤하늘 별빛이 반짝이는 프리미엄 아카데미 망토",
  },
];

export const FREE_AVATAR_HATS: readonly FreeAvatarOption[] = [
  {
    id: "hat-beret",
    name: "프렌치 울 베레모",
    slot: "hat",
    tag: "감성",
    swatch: "#BE123C",
    description: "세련된 포인트를 더해 주는 클래식 베레모",
  },
  {
    id: "hat-headset",
    name: "스튜디오 헤드셋",
    slot: "hat",
    tag: "트렌디",
    swatch: "#38BDF8",
    description: "음악과 함께 캠퍼스를 탐험하는 게이밍 헤드셋",
  },
  {
    id: "hat-bunny",
    name: "토끼 귀 비니",
    slot: "hat",
    tag: "인기",
    swatch: "#F9A8D4",
    description: "ZEP 감성 가득한 보들보들 토끼 귀 모자",
  },
  {
    id: "hat-cat-ears",
    name: "고양이 귀 머리띠",
    slot: "hat",
    tag: "큐티",
    swatch: "#EC4899",
    description: "핑크 이너 이어가 포인트인 고양이 귀 머리띠",
  },
  {
    id: "hat-cap",
    name: "캠퍼스 볼캡",
    slot: "hat",
    tag: "스포티",
    swatch: "#2563EB",
    description: "경쾌한 스포티 엠블럼 볼캡",
  },
  {
    id: "hat-crown",
    name: "금융왕 골드 티아라",
    slot: "hat",
    tag: "스페셜",
    swatch: "#EAB308",
    description: "보석이 반짝이는 명예 금융왕 왕관",
  },
];

export const FREE_AVATAR_EYEWEAR: readonly FreeAvatarOption[] = [
  {
    id: "eye-glasses",
    name: "라운드 메탈 안경",
    slot: "eyewear",
    tag: "스마트",
    swatch: "#6366F1",
    description: "지적인 금융 애널리스트 느낌의 얇은 라운드 안경",
  },
  {
    id: "eye-sunglasses",
    name: "네이비 틴트 선글라스",
    slot: "eyewear",
    tag: "시크",
    swatch: "#0F172A",
    description: "세련된 반사광이 들어간 모던 선글라스",
  },
  {
    id: "eye-blush-star",
    name: "별빛 치크 스티커",
    slot: "eyewear",
    tag: "큐티",
    swatch: "#F59E0B",
    description: "볼 위에 반짝이는 작은 별 스티커 포인트",
  },
];

export const FREE_AVATAR_PETS: readonly FreeAvatarOption[] = [
  {
    id: "pet-sprout",
    name: "유스핀 새싹 펫",
    slot: "pet",
    tag: "마스코트",
    swatch: "#22C55E",
    description: "통통 따라다니는 유스핀랩 공식 새싹 친구",
  },
  {
    id: "pet-shiba",
    name: "코기 강아지 펫",
    slot: "pet",
    tag: "인기",
    swatch: "#F59E0B",
    description: "귀가 쫑긋한 충직한 캠퍼스 강아지 파트너",
  },
  {
    id: "pet-cat",
    name: "치즈 고양이 펫",
    slot: "pet",
    tag: "러블리",
    swatch: "#FB923C",
    description: "도도하고 귀여운 학교 지킴이 아기 고양이",
  },
  {
    id: "pet-drone",
    name: "핀테크 미니 드론",
    slot: "pet",
    tag: "미래",
    swatch: "#38BDF8",
    description: "옆에서 반짝이며 날아다니는 스마트 금융 드론",
  },
];

export const ALL_FREE_AVATAR_OPTIONS: readonly FreeAvatarOption[] = [
  ...FREE_AVATAR_CHARACTERS,
  ...FREE_AVATAR_HAIR_STYLES,
  ...FREE_AVATAR_OUTFITS,
  ...FREE_AVATAR_HATS,
  ...FREE_AVATAR_EYEWEAR,
  ...FREE_AVATAR_PETS,
];

const FREE_OPTION_SLOT_MAP = new Map<string, FreeAvatarOption["slot"]>(
  ALL_FREE_AVATAR_OPTIONS.map((opt) => [opt.id, opt.slot]),
);

const FREE_HAIR_COLOR_SET = new Set(FREE_HAIR_COLORS.map((c) => c.hex.toUpperCase()));

export function isFreeAvatarOptionForSlot(
  slot: FreeAvatarOption["slot"],
  itemId: string,
): boolean {
  return FREE_OPTION_SLOT_MAP.get(itemId) === slot;
}

export function sanitizeFreeAvatarEquipped(
  input: EquippedCosmetics | undefined,
): EquippedCosmetics {
  if (!input) return {};
  const clean: EquippedCosmetics = {};

  if (input.character && isFreeAvatarOptionForSlot("character", input.character)) {
    clean.character = input.character;
  }
  if (input.hair && isFreeAvatarOptionForSlot("hair", input.hair)) {
    clean.hair = input.hair;
  }
  if (
    input.hairColor &&
    /^#[0-9a-fA-F]{6}$/.test(input.hairColor) &&
    FREE_HAIR_COLOR_SET.has(input.hairColor.toUpperCase())
  ) {
    clean.hairColor = input.hairColor;
  }
  if (input.outfit && isFreeAvatarOptionForSlot("outfit", input.outfit)) {
    clean.outfit = input.outfit;
  }
  if (input.hat && isFreeAvatarOptionForSlot("hat", input.hat)) {
    clean.hat = input.hat;
  }
  if (input.eyewear && isFreeAvatarOptionForSlot("eyewear", input.eyewear)) {
    clean.eyewear = input.eyewear;
  }
  if (input.pet && isFreeAvatarOptionForSlot("pet", input.pet)) {
    clean.pet = input.pet;
  }
  return clean;
}

export function createRandomFreeAvatarStyle(
  rng: () => number = Math.random,
): { avatarColor: string; equipped: EquippedCosmetics } {
  const pick = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(rng() * arr.length) % arr.length]!;

  const character = pick(FREE_AVATAR_CHARACTERS);
  const accent = pick(FREE_AVATAR_ACCENT_COLORS);
  const hair = pick(FREE_AVATAR_HAIR_STYLES);
  const hairColor = pick(FREE_HAIR_COLORS);
  const outfit = pick(FREE_AVATAR_OUTFITS);
  const hat = rng() < 0.55 ? pick(FREE_AVATAR_HATS).id : undefined;
  const eyewear = rng() < 0.35 ? pick(FREE_AVATAR_EYEWEAR).id : undefined;
  const pet = rng() < 0.65 ? pick(FREE_AVATAR_PETS).id : undefined;

  return {
    avatarColor: accent.hex,
    equipped: {
      character: character.id,
      hair: hair.id,
      hairColor: hairColor.hex,
      outfit: outfit.id,
      ...(hat ? { hat } : {}),
      ...(eyewear ? { eyewear } : {}),
      ...(pet ? { pet } : {}),
    },
  };
}
