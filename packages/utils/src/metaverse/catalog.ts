/**
 * @file 유스핀 타운 학년 트랙, 아이템 마스터, 돌발 생활 이벤트 카탈로그.
 * @remarks 무기류 제외(공교육 적합). 욕구(치장·가구)와 자산(경제 도구)을 명확히 구분합니다.
 */
import type {
  GradeTrack,
  ItemDef,
  ItemKind,
  UnexpectedEventDef,
} from "./types";

export interface GradeTrackMeta {
  id: GradeTrack;
  label: string;
  shortLabel: string;
  ageRange: string;
  description: string;
  interestType: "simple" | "compound";
  baseInterestRate: number;
  startingCash: number;
  eventCostMultiplier: number;
  accentColor: string;
}

export const GRADE_TRACK_META: Record<GradeTrack, GradeTrackMeta> = {
  elementary: {
    id: "elementary",
    label: "스타터 코스",
    shortLabel: "스타터",
    ageRange: "입문 · 기초 과정",
    description: "합리적 소비 판단, 예산 관리, 단리 저축의 기본 원리",
    interestType: "simple",
    baseInterestRate: 0.05,
    startingCash: 100_000,
    eventCostMultiplier: 0.7,
    accentColor: "#2E9E6E",
  },
  middle: {
    id: "middle",
    label: "스탠다드 코스",
    shortLabel: "스탠다드",
    ageRange: "실전 · 일반 과정",
    description: "금융기관·상품 비교, 복리 효과, 기회비용과 분산 전략",
    interestType: "compound",
    baseInterestRate: 0.06,
    startingCash: 300_000,
    eventCostMultiplier: 1.0,
    accentColor: "#1C8254",
  },
  high: {
    id: "high",
    label: "마스터 · 연수 코스",
    shortLabel: "마스터·연수",
    ageRange: "심화 · 기업 연수",
    description: "신용·인플레이션 대응, 리스크 관리, 실전 재무 의사결정",
    interestType: "compound",
    baseInterestRate: 0.08,
    startingCash: 500_000,
    eventCostMultiplier: 1.4,
    accentColor: "#115437",
  },
};

export const GOLDEN_PIGGYBANK_ITEM_ID = "tool-piggybank";
export const INSURANCE_ITEM_ID = "tool-insurance";
export const NEWSPAPER_ITEM_ID = "tool-newspaper";
export const BICYCLE_ITEM_ID = "tool-bicycle";

export const GOLDEN_PIGGYBANK_BONUS_RATE = 0.03;

export const METAVERSE_ITEMS: readonly ItemDef[] = [
  // [자산 · 경제 도구]
  {
    id: INSURANCE_ITEM_ID,
    name: "생활 보험권",
    description: "돌발 생활 지출 이벤트가 발생했을 때 비용을 100% 방어합니다. (1회 소모)",
    kind: "asset_tool",
    price: 20_000,
    consumable: true,
    emoji: "🛡️",
    accentColor: "#0ea5e9",
    educationNote: "예측할 수 없는 위험에 대비하는 보험의 원리를 배워요.",
  },
  {
    id: GOLDEN_PIGGYBANK_ITEM_ID,
    name: "황금 저금통",
    description: "핀플레이 중앙은행의 일일 이자율을 영구적으로 +3%p 높여줍니다.",
    kind: "asset_tool",
    price: 70_000,
    consumable: false,
    emoji: "🐷",
    accentColor: "#f59e0b",
    educationNote: "저축 수익률을 높이는 금융 상품 선택의 중요성을 체감해요.",
  },
  {
    id: NEWSPAPER_ITEM_ID,
    name: "청소년 경제신문",
    description: "퀴즈 풀이 시 초성 힌트(단답형) 또는 핵심 힌트(OX)를 1회 확인합니다.",
    kind: "asset_tool",
    price: 10_000,
    consumable: true,
    emoji: "📰",
    accentColor: "#14b8a6",
    educationNote: "경제 정보와 지식이 더 나은 의사결정을 돕는 자산이 됩니다.",
  },
  {
    id: BICYCLE_ITEM_ID,
    name: "스피드 자전거",
    description: "캠퍼스 안에서의 이동 속도가 영구적으로 1.45배 빨라집니다.",
    kind: "asset_tool",
    price: 80_000,
    consumable: false,
    emoji: "🚲",
    accentColor: "#10b981",
    educationNote: "시간과 효율을 높여주는 생산적 자산 소비를 경험해요.",
  },

  // [욕구 · 아바타 치장]
  {
    id: "hat-cap",
    name: "캠퍼스 볼캡",
    description: "경쾌한 스포티 모자로 아바타에 포인트를 줘요.",
    kind: "want_cosmetic",
    slot: "hat",
    price: 20_000,
    consumable: false,
    emoji: "🧢",
    accentColor: "#3b82f6",
    educationNote: "갖고 싶은 꾸미기 아이템은 예산을 확인하고 계획적으로 구매해요.",
  },
  {
    id: "hat-cat-ears",
    name: "고양이 귀 머리띠",
    description: "참여자들 사이에서 인기 만점인 귀여운 머리띠예요.",
    kind: "want_cosmetic",
    slot: "hat",
    price: 30_000,
    consumable: false,
    emoji: "🐱",
    accentColor: "#ec4899",
    educationNote: "유행 아이템을 사기 전 정말 필요한지 한 번 더 생각해 봐요.",
  },
  {
    id: "hat-crown",
    name: "금융왕 황금왕관",
    description: "목표 저축으로 도전할 만한 반짝이는 왕관이에요.",
    kind: "want_cosmetic",
    slot: "hat",
    price: 150_000,
    consumable: false,
    emoji: "👑",
    accentColor: "#eab308",
    educationNote: "큰 목표 아이템은 저축과 이자를 활용해 차근차근 모아보세요.",
  },
  {
    id: "eye-sunglasses",
    name: "쿨 선글라스",
    description: "햇살 가득한 핀플레이 캠퍼스에 어울리는 선글라스예요.",
    kind: "want_cosmetic",
    slot: "eyewear",
    price: 25_000,
    consumable: false,
    emoji: "🕶️",
    accentColor: "#334155",
    educationNote: "기분 전환용 소비도 예산 범위 안에서 즐기는 습관이 중요해요.",
  },
  {
    id: "eye-glasses",
    name: "스마트 애널리스트 안경",
    description: "금융 전문가 느낌이 물씬 나는 동그란 안경이에요.",
    kind: "want_cosmetic",
    slot: "eyewear",
    price: 25_000,
    consumable: false,
    emoji: "👓",
    accentColor: "#6366f1",
    educationNote: "비슷한 가격대의 다른 선택지(기회비용)와 비교해 보세요.",
  },
  {
    id: "outfit-hoodie",
    name: "민트 시그니처 후드",
    description: "유스핀랩 시그니처 컬러의 편안한 후드티예요.",
    kind: "want_cosmetic",
    slot: "outfit",
    price: 50_000,
    consumable: false,
    emoji: "🧥",
    accentColor: "#10b981",
    educationNote: "의류 소비 전 남은 비상금과 저축 목표를 점검해 봐요.",
  },
  {
    id: "outfit-cape",
    name: "별빛 히어로 망토",
    description: "걸을 때마다 반짝이는 프리미엄 코스튬 망토예요.",
    kind: "want_cosmetic",
    slot: "outfit",
    price: 100_000,
    consumable: false,
    emoji: "🦸",
    accentColor: "#8b5cf6",
    educationNote: "고가의 꾸미기 소비는 저축 계획과 균형을 맞춰야 해요.",
  },
  {
    id: "pet-sprout",
    name: "유스핀 새싹 펫",
    description: "아바타 옆을 통통 따라다니는 유스핀랩 마스코트 새싹이에요.",
    kind: "want_cosmetic",
    slot: "pet",
    price: 120_000,
    consumable: false,
    emoji: "🌱",
    accentColor: "#22c55e",
    educationNote: "목표 금액을 정하고 꾸준히 모아 성취감을 느껴보세요.",
  },

  // [욕구 · 마이룸 가구]
  {
    id: "furn-plant",
    name: "몬스테라 화분",
    description: "마이룸에 싱그러움을 더하는 초록 화분이에요.",
    kind: "want_furniture",
    price: 30_000,
    consumable: false,
    emoji: "🪴",
    accentColor: "#16a34a",
    educationNote: "작은 소비라도 거래 내역에 기록하면 흐름이 한눈에 보여요.",
  },
  {
    id: "furn-lamp",
    name: "무드 스탠드 조명",
    description: "따뜻한 빛으로 방 분위기를 바꿔주는 스탠드예요.",
    kind: "want_furniture",
    price: 40_000,
    consumable: false,
    emoji: "💡",
    accentColor: "#f59e0b",
    educationNote: "방 꾸미기 예산을 미리 정해두고 소비해 보세요.",
  },
  {
    id: "furn-desk",
    name: "원목 스터디 책상",
    description: "깔끔하게 자산 계획을 정리할 수 있는 튼튼한 책상이에요.",
    kind: "want_furniture",
    price: 60_000,
    consumable: false,
    emoji: "🪑",
    accentColor: "#b45309",
    educationNote: "오래 쓸 수 있는 물건은 가성비와 내구성을 함께 따져봐요.",
  },
  {
    id: "furn-bookshelf",
    name: "미니 경제 서재",
    description: "금융·경제 도서가 빼곡히 꽂힌 마이룸 책장이에요.",
    kind: "want_furniture",
    price: 80_000,
    consumable: false,
    emoji: "📚",
    accentColor: "#0284c7",
    educationNote: "자기계발과 인테리어 사이에서 우선순위를 정해봐요.",
  },
  {
    id: "furn-chair",
    name: "프리미엄 게이밍 의자",
    description: "목표 저축으로 꼭 갖고 싶은 하이엔드 의자예요.",
    kind: "want_furniture",
    price: 180_000,
    consumable: false,
    emoji: "🛋️",
    accentColor: "#e11d48",
    educationNote: "지금 당장 못 사더라도 저축 목표를 세우면 결국 살 수 있어요.",
  },
  {
    id: "furn-trophy",
    name: "금융 마스터 트로피",
    description: "최고의 계획 소비자에게 어울리는 마이룸 기념 트로피예요.",
    kind: "want_furniture",
    price: 250_000,
    consumable: false,
    emoji: "🏆",
    accentColor: "#ca8a04",
    educationNote: "장기 목표 달성을 위한 인내와 저축 습관의 상징이에요.",
  },
];

export const UNEXPECTED_EVENTS: readonly UnexpectedEventDef[] = [
  {
    id: "evt-umbrella",
    title: "갑작스러운 소나기!",
    description: "이동 중 갑자기 비가 쏟아져 편의점에서 우산을 사야 했어요.",
    baseCost: 15_000,
    emoji: "☔",
    lesson: "예상치 못한 날씨나 상황을 대비해 항상 비상금을 남겨두세요.",
  },
  {
    id: "evt-supplies",
    title: "긴급 준비물 지출!",
    description: "예정된 활동에 필요한 준비물을 급히 구매해야 했어요.",
    baseCost: 18_000,
    emoji: "🎨",
    lesson: "미리 점검하면 불필요한 지출을 줄이고 비상금을 지킬 수 있어요.",
  },
  {
    id: "evt-birthday",
    title: "동료·친구 생일 축하!",
    description: "가까운 친구의 생일에 작은 축하 선물을 준비했어요.",
    baseCost: 25_000,
    emoji: "🎂",
    lesson: "경조사나 선물처럼 비정기 지출도 월간 예산에 조금씩 떼어두면 좋아요.",
  },
  {
    id: "evt-tire",
    title: "자전거 타이어 펑크!",
    description: "캠퍼스를 달리다 바퀴에 바람이 빠져 수리점에 들렀어요.",
    baseCost: 22_000,
    emoji: "🔧",
    lesson: "사고나 고장은 언제든 생길 수 있어요. 보험과 비상금이 든든한 방패예요.",
  },
  {
    id: "evt-screen",
    title: "액정 보호필름 교체",
    description: "휴대폰을 떨어뜨려 깨진 보호필름을 새로 붙였어요.",
    baseCost: 20_000,
    emoji: "📱",
    lesson: "물건을 소중히 다루는 것도 훌륭한 절약 습관이에요.",
  },
  {
    id: "evt-snack-fee",
    title: "팀 단체 간식 회비",
    description: "함께 나누어 먹는 단체 간식 회비를 냈어요.",
    baseCost: 15_000,
    emoji: "🍕",
    lesson: "현금을 전부 써버리면 꼭 필요한 회비를 낼 때 곤란해질 수 있어요.",
  },
];

const ITEM_BY_ID_MAP: ReadonlyMap<string, ItemDef> = new Map(
  METAVERSE_ITEMS.map((item) => [item.id, item]),
);

const ITEMS_BY_KIND_MAP: ReadonlyMap<ItemKind, readonly ItemDef[]> = new Map<
  ItemKind,
  readonly ItemDef[]
>([
  [
    "asset_tool",
    METAVERSE_ITEMS.filter((item) => item.kind === "asset_tool"),
  ],
  [
    "want_cosmetic",
    METAVERSE_ITEMS.filter((item) => item.kind === "want_cosmetic"),
  ],
  [
    "want_furniture",
    METAVERSE_ITEMS.filter((item) => item.kind === "want_furniture"),
  ],
]);

export function getItemById(id: string): ItemDef | undefined {
  return ITEM_BY_ID_MAP.get(id);
}

export function getItemsByKind(kind: ItemKind): readonly ItemDef[] {
  return ITEMS_BY_KIND_MAP.get(kind) ?? [];
}
