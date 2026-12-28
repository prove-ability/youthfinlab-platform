/**
 * @file 용돈 교육 메타버스(YouthFin Town) 공통 도메인 타입.
 * @remarks 사용 앱: apps/metaverse, apps/admin, packages/db, tests.
 */

export type GradeTrack = "elementary" | "middle" | "high";
export type QuizType = "ox" | "short";
export type QuizCategory =
  | "allowance"
  | "saving"
  | "spending"
  | "credit"
  | "investing";

export type ItemKind = "want_cosmetic" | "want_furniture" | "asset_tool";
export type CosmeticSlot =
  | "character"
  | "hair"
  | "hat"
  | "eyewear"
  | "outfit"
  | "pet";

export type LedgerEntryType =
  | "quiz_reward"
  | "deposit"
  | "withdraw"
  | "interest"
  | "buy_want"
  | "buy_asset"
  | "impulse_buy"
  | "unexpected_expense"
  | "insurance_saved";

export type PersonaCode =
  | "saver_master"
  | "asset_builder"
  | "balanced_planner"
  | "impulse_explorer"
  | "starter_learner";

export type TownZoneId =
  | "ox_plaza"
  | "quiz_center"
  | "bank"
  | "shop"
  | "my_room";

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: ItemKind;
  slot?: CosmeticSlot;
  price: number;
  consumable: boolean;
  emoji: string;
  accentColor: string;
  educationNote: string;
}

/** 아바타의 외형에만 사용합니다. 참여자의 나이 및 수업 대상과 독립적입니다. */
export type AvatarAge = "child" | "teen" | "young" | "mature";

export interface AvatarAppearance {
  gender: "female" | "male";
  age: AvatarAge;
  face: "classic" | "round" | "heart" | "square" | "long";
  hair: "buns" | "bob" | "waves" | "pony" | "twins" | "sleek" | "side" | "crop" | "curls" | "part";
  hairColor: string;
  skin: string;
  eyes: "round" | "smile" | "sparkle" | "cool" | "heart" | "puppy" | "cat" | "sleepy";
  eyeColor: string;
  /** The human preset whose clothes to wear, independent of face and hair. */
  costume: string;
}

export interface EquippedCosmetics {
  /** Explicit choices only. Old profiles had unrelated, auto-filled hair and outfit slots. */
  appearance?: Partial<AvatarAppearance>;
  character?: string;
  hair?: string;
  hairColor?: string;
  hat?: string;
  eyewear?: string;
  outfit?: string;
  pet?: string;
}

export interface RoomPlacement {
  itemId: string;
  col: number; // 0..5
  row: number; // 0..3
}

export interface UnexpectedEventDef {
  id: string;
  title: string;
  description: string;
  baseCost: number;
  emoji: string;
  lesson: string;
}

export interface FlashSaleOffer {
  itemId: string;
  itemName: string;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  headline: string;
  emoji: string;
}

export interface SeedQuizDef {
  slug: string;
  gradeTrack: GradeTrack;
  quizType: QuizType;
  prompt: string;
  acceptedAnswers: string[];
  hintText: string;
  explanation: string;
  rewardAmount: number;
  category: QuizCategory;
}

/**
 * 클라이언트에 안전하게 노출되는 퀴즈 DTO (정답 필드 제외).
 */
export interface PublicQuizDto {
  id: string;
  gradeTrack: GradeTrack;
  quizType: QuizType;
  prompt: string;
  rewardAmount: number;
  category: QuizCategory;
  isCustom: boolean;
  alreadySolved: boolean;
}

export interface LedgerEntryDto {
  id: string;
  entryType: LedgerEntryType;
  amount: number;
  balanceAfter: number;
  description: string;
  virtualDay: number;
  createdAt: string;
}

export interface OwnedItemDto {
  itemId: string;
  quantity: number;
}

export interface DayAdvanceResult {
  newVirtualDay: number;
  interestEarned: number;
  interestRateApplied: number;
  unexpectedEvent: {
    eventId: string;
    title: string;
    description: string;
    cost: number;
    protectedByInsurance: boolean;
    lesson: string;
    emoji: string;
  } | null;
  flashSale: FlashSaleOffer | null;
}

export interface FinancialReport {
  totalAssets: number;
  cash: number;
  savings: number;
  totalEarned: number;
  totalWantSpent: number;
  totalAssetSpent: number;
  totalInterestEarned: number;
  totalUnexpectedSpent: number;
  insuranceSavedCount: number;
  savingsRate: number; // 0..100
  assetRatio: number; // 0..100
  quizAccuracy: number; // 0..100
  totalQuizAttempts: number;
  correctQuizCount: number;
  impulseBuyCount: number;
  resistedImpulseCount: number;
  impulseControlRate: number; // 0..100
  personaCode: PersonaCode;
  personaTitle: string;
  personaBadge: string;
  personaSummary: string;
  strengths: string[];
  advice: string[];
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Rect2D {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TownZoneDef {
  id: TownZoneId;
  label: string;
  subtitle: string;
  rect: Rect2D;
  triggerRect: Rect2D;
  color: string;
  emoji: string;
}

export interface NpcActor {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  waitTimer: number;
  greeting?: string;
}

export interface TownDiscoverySpot {
  id: string;
  title: string;
  tip: string;
  emoji: string;
  x: number;
  y: number;
  district: string;
}

export interface SpeedBoostPad {
  id: string;
  rect: Rect2D;
  direction: "up" | "down" | "left" | "right";
}

export interface CampusStaircase {
  id: string;
  label: string;
  rect: Rect2D;
}

export const TOWN_EMOTES = ["👍", "🎉", "💡", "💖", "👋"] as const;
export type TownEmote = (typeof TOWN_EMOTES)[number];

export interface ClassmatePresenceDto {
  profileId: string;
  nickname: string;
  avatarColor: string;
  equipped: EquippedCosmetics;
  x: number;
  y: number;
  emote: TownEmote | null;
  emoteAt: string | null;
}
