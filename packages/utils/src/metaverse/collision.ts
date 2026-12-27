/**
 * @file 2D RPG 스크롤형 메타버스 타운(1920×1280) 좌표, 카메라 추적, 충돌 감지, 5대 구역, 스피드 패드, 탐험 보물 포인트, NPC AI 순수 유틸.
 */
import type {
  NpcActor,
  Point2D,
  Rect2D,
  SpeedBoostPad,
  TownDiscoverySpot,
  TownZoneDef,
  TownZoneId,
} from "./types";

export const WORLD_WIDTH = 1920;
export const WORLD_HEIGHT = 1280;
export const VIEWPORT_WIDTH = 960;
export const VIEWPORT_HEIGHT = 600;
export const PLAYER_RADIUS = 16;
export const BASE_PLAYER_SPEED = 235; // px/sec (대형 오픈 타운에 맞춘 쾌적한 이동속도)
export const BICYCLE_SPEED_MULTIPLIER = 1.45;
export const SPEED_PAD_MULTIPLIER = 1.55;

export const PLAYER_SPAWN: Point2D = { x: 960, y: 690 };

/**
 * 5대 인터랙션 구역 (건물/광장 영역 + 진입 트리거 영역).
 */
export const TOWN_ZONES: readonly TownZoneDef[] = [
  {
    id: "ox_plaza",
    label: "OX 퀴즈 아레나",
    subtitle: "O / X 발판으로 직접 걸어가 정답을 맞혀요!",
    rect: { x: 720, y: 80, width: 480, height: 245 },
    triggerRect: { x: 720, y: 80, width: 480, height: 265 },
    color: "#3b82f6",
    emoji: "⭕",
  },
  {
    id: "quiz_center",
    label: "단답 퀴즈 아카데미",
    subtitle: "멘토와 대화하며 단답형 금융 퀴즈 도전!",
    rect: { x: 170, y: 150, width: 260, height: 165 },
    triggerRect: { x: 205, y: 295, width: 190, height: 65 },
    color: "#8b5cf6",
    emoji: "🎓",
  },
  {
    id: "bank",
    label: "유스핀 중앙은행",
    subtitle: "저축·목표 저축·일일 이자 정산",
    rect: { x: 1490, y: 150, width: 260, height: 165 },
    triggerRect: { x: 1525, y: 295, width: 190, height: 65 },
    color: "#10b981",
    emoji: "🏦",
  },
  {
    id: "shop",
    label: "타운 상점",
    subtitle: "스타일·가구(꾸미기) vs 보험·저금통(자산)",
    rect: { x: 170, y: 810, width: 270, height: 170 },
    triggerRect: { x: 205, y: 760, width: 200, height: 65 },
    color: "#f59e0b",
    emoji: "🛍️",
  },
  {
    id: "my_room",
    label: "마이룸 빌리지",
    subtitle: "방 꾸미기 · 아바타 · 용돈기입장 · 성향 진단",
    rect: { x: 1480, y: 810, width: 270, height: 170 },
    triggerRect: { x: 1515, y: 760, width: 200, height: 65 },
    color: "#ec4899",
    emoji: "🏠",
  },
];

/**
 * OX 아레나 내부의 대형 O / X 발판 (아바타가 실제로 서서 정답 선택).
 */
export const OX_PAD_O: Rect2D = { x: 752, y: 138, width: 186, height: 154 };
export const OX_PAD_X: Rect2D = { x: 982, y: 138, width: 186, height: 154 };

/**
 * 주요 도로에 배치된 스피드 부스트 패드 (밟으면 2.5초간 1.55배 가속 + 스파클!).
 */
export const SPEED_BOOST_PADS: readonly SpeedBoostPad[] = [
  {
    id: "boost-north",
    rect: { x: 932, y: 410, width: 56, height: 56 },
    direction: "up",
  },
  {
    id: "boost-west",
    rect: { x: 560, y: 584, width: 56, height: 56 },
    direction: "left",
  },
  {
    id: "boost-east",
    rect: { x: 1304, y: 584, width: 56, height: 56 },
    direction: "right",
  },
  {
    id: "boost-south",
    rect: { x: 932, y: 830, width: 56, height: 56 },
    direction: "down",
  },
];

/**
 * 타운 곳곳에 숨겨진 6개 금융 보물 포인트 (탐험 도감 수집 요소).
 */
export const TOWN_DISCOVERY_SPOTS: readonly TownDiscoverySpot[] = [
  {
    id: "spot-plaza-fountain",
    title: "분수대의 선저축 비밀",
    tip: "용돈을 받으면 쓰기 전에 30%부터 은행에 저축하는 '선저축 후소비'가 부자의 첫걸음이에요!",
    emoji: "⛲",
    x: 960,
    y: 525,
    district: "중앙 분수 광장",
  },
  {
    id: "spot-west-pond",
    title: "힐링 연못의 비상금 지혜",
    tip: "갑작스러운 비나 준비물 지출에 대비해 현금 일부를 비상금으로 남겨 두면 당황하지 않아요.",
    emoji: "🦆",
    x: 415,
    y: 560,
    district: "서쪽 오리 연못",
  },
  {
    id: "spot-academy-garden",
    title: "아카데미의 72 법칙 비석",
    tip: "72를 연 이자율(%)로 나누면 복리로 원금이 2배가 되는 기간을 빠르게 계산할 수 있어요!",
    emoji: "📜",
    x: 525,
    y: 225,
    district: "퀴즈 아카데미 정원",
  },
  {
    id: "spot-bank-vault",
    title: "중앙은행 황금저금통 꿀팁",
    tip: "상점의 '황금 저금통'을 보유하면 은행 일일 이자율이 영구적으로 +3%p 올라가요!",
    emoji: "🪙",
    x: 1385,
    y: 230,
    district: "중앙은행 앞마당",
  },
  {
    id: "spot-shop-alley",
    title: "상점가 10초 멈춤 법칙",
    tip: "'오늘만 특가!' 문구를 봐도 10초만 멈춰서 '지금 꼭 필요한가?' 생각하면 충동구매가 확 줄어요.",
    emoji: "🏷️",
    x: 525,
    y: 935,
    district: "상점가 산책로",
  },
  {
    id: "spot-south-park",
    title: "보물 공원의 목표 저축 나무",
    tip: "갖고 싶은 큰 아이템은 포기하지 말고 은행에서 '목표 저축'을 정해 이자와 함께 모아 보세요!",
    emoji: "🌳",
    x: 960,
    y: 1125,
    district: "남쪽 보물 공원",
  },
];

/**
 * 걸어서 통과할 수 없는 고체 건물 벽체 및 지형 장애물 (OX 아레나는 열린 광장).
 */
export const SOLID_OBSTACLES: readonly Rect2D[] = [
  // 단답 퀴즈 아카데미 본체
  { x: 170, y: 150, width: 260, height: 145 },
  // 유스핀 중앙은행 본체
  { x: 1490, y: 150, width: 260, height: 145 },
  // 타운 상점 본체
  { x: 170, y: 828, width: 270, height: 152 },
  // 마이룸 빌리지 본체
  { x: 1480, y: 828, width: 270, height: 152 },
  // 중앙 광장 분수대
  { x: 924, y: 576, width: 72, height: 72 },
  // 서쪽 오리 연못 (다리 위 y: 575..645 는 통과 가능)
  { x: 255, y: 455, width: 120, height: 112 },
  { x: 255, y: 655, width: 120, height: 95 },
];

export function pointInRect(point: Point2D, rect: Rect2D): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function circleIntersectsRect(
  center: Point2D,
  radius: number,
  rect: Rect2D,
): boolean {
  const closestX = Math.max(rect.x, Math.min(center.x, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(center.y, rect.y + rect.height));
  const dx = center.x - closestX;
  const dy = center.y - closestY;
  return dx * dx + dy * dy < radius * radius;
}

/**
 * 플레이어를 부드럽게 따라가며 월드 경계 안에 클램핑하는 2D 카메라 계산.
 */
export function computeCameraPosition(params: {
  player: Point2D;
  currentCamera: Point2D;
  viewportWidth?: number;
  viewportHeight?: number;
  dtSeconds?: number;
  snap?: boolean;
}): Point2D {
  const vw = params.viewportWidth ?? VIEWPORT_WIDTH;
  const vh = params.viewportHeight ?? VIEWPORT_HEIGHT;
  const maxCamX = Math.max(0, WORLD_WIDTH - vw);
  const maxCamY = Math.max(0, WORLD_HEIGHT - vh);

  const desiredX = Math.max(0, Math.min(maxCamX, params.player.x - vw / 2));
  const desiredY = Math.max(0, Math.min(maxCamY, params.player.y - vh / 2));

  if (params.snap || params.dtSeconds === undefined) {
    return { x: desiredX, y: desiredY };
  }

  const alpha = 1 - Math.exp(-8.5 * Math.max(0, params.dtSeconds));
  return {
    x: params.currentCamera.x + (desiredX - params.currentCamera.x) * alpha,
    y: params.currentCamera.y + (desiredY - params.currentCamera.y) * alpha,
  };
}

/**
 * 축 분리(Axis-separated) 슬라이딩 충돌 처리 + 맵 경계 클램핑.
 */
export function resolvePlayerMovement(
  current: Point2D,
  delta: Point2D,
  radius: number = PLAYER_RADIUS,
  obstacles: readonly Rect2D[] = SOLID_OBSTACLES,
): Point2D {
  const clampX = (x: number) => Math.max(radius, Math.min(WORLD_WIDTH - radius, x));
  const clampY = (y: number) => Math.max(radius, Math.min(WORLD_HEIGHT - radius, y));

  let nextX = clampX(current.x + delta.x);
  let nextY = current.y;

  if (obstacles.some((obs) => circleIntersectsRect({ x: nextX, y: nextY }, radius, obs))) {
    nextX = current.x;
  }

  nextY = clampY(current.y + delta.y);
  if (obstacles.some((obs) => circleIntersectsRect({ x: nextX, y: nextY }, radius, obs))) {
    nextY = current.y;
  }

  return { x: nextX, y: nextY };
}

export function detectActiveZone(pos: Point2D): TownZoneId | null {
  for (const zone of TOWN_ZONES) {
    if (pointInRect(pos, zone.triggerRect)) {
      return zone.id;
    }
  }
  return null;
}

export function detectOxPad(pos: Point2D): "O" | "X" | null {
  if (pointInRect(pos, OX_PAD_O)) return "O";
  if (pointInRect(pos, OX_PAD_X)) return "X";
  return null;
}

export function detectSpeedPad(pos: Point2D): SpeedBoostPad | null {
  for (const pad of SPEED_BOOST_PADS) {
    if (pointInRect(pos, pad.rect)) {
      return pad;
    }
  }
  return null;
}

export function detectDiscoverySpot(
  pos: Point2D,
  radius = 34,
): TownDiscoverySpot | null {
  for (const spot of TOWN_DISCOVERY_SPOTS) {
    if (Math.hypot(pos.x - spot.x, pos.y - spot.y) <= radius) {
      return spot;
    }
  }
  return null;
}

export function createInitialNpcs(): NpcActor[] {
  return [
    {
      id: "npc-minsu",
      name: "민수",
      x: 840,
      y: 215,
      vx: 0,
      vy: 0,
      color: "#60a5fa",
      homeX: 840,
      homeY: 215,
      targetX: 1050,
      targetY: 215,
      waitTimer: 0.4,
      greeting: "OX 아레나에서 같이 퀴즈 풀자!",
    },
    {
      id: "npc-jiwon",
      name: "지원",
      x: 1065,
      y: 235,
      vx: 0,
      vy: 0,
      color: "#f472b6",
      homeX: 1065,
      homeY: 225,
      targetX: 865,
      targetY: 205,
      waitTimer: 0.9,
      greeting: "연속 정답하면 보너스가 붙어!",
    },
    {
      id: "npc-haneul",
      name: "하늘",
      x: 870,
      y: 660,
      vx: 0,
      vy: 0,
      color: "#34d399",
      homeX: 880,
      homeY: 660,
      targetX: 1050,
      targetY: 685,
      waitTimer: 1.1,
      greeting: "분수대 근처에 숨겨진 꿀팁이 있대!",
    },
    {
      id: "npc-seojun",
      name: "서준",
      x: 495,
      y: 720,
      vx: 0,
      vy: 0,
      color: "#fbbf24",
      homeX: 480,
      homeY: 730,
      targetX: 350,
      targetY: 775,
      waitTimer: 0.5,
      greeting: "상점 자전거 사면 진짜 빨라져!",
    },
    {
      id: "npc-yuna",
      name: "유나",
      x: 1390,
      y: 420,
      vx: 0,
      vy: 0,
      color: "#a78bfa",
      homeX: 1410,
      homeY: 420,
      targetX: 1560,
      targetY: 360,
      waitTimer: 0.7,
      greeting: "은행에 저축하면 매일 이자가 쑥쑥!",
    },
    {
      id: "npc-doyoon",
      name: "도윤",
      x: 960,
      y: 1015,
      vx: 0,
      vy: 0,
      color: "#fb7185",
      homeX: 960,
      homeY: 1020,
      targetX: 1080,
      targetY: 1080,
      waitTimer: 0.3,
      greeting: "남쪽 보물 공원 산책 너무 좋다~",
    },
    {
      id: "npc-chaewon",
      name: "채원",
      x: 420,
      y: 390,
      vx: 0,
      vy: 0,
      color: "#38bdf8",
      homeX: 400,
      homeY: 390,
      targetX: 300,
      targetY: 340,
      waitTimer: 0.8,
      greeting: "단답 퀴즈는 경제신문 힌트가 최고야!",
    },
    {
      id: "npc-siwoo",
      name: "시우",
      x: 1410,
      y: 750,
      vx: 0,
      vy: 0,
      color: "#fb923c",
      homeX: 1420,
      homeY: 750,
      targetX: 1560,
      targetY: 780,
      waitTimer: 0.6,
      greeting: "마이룸 꾸미고 리포트 카드 뽑았어!",
    },
  ];
}

const NPC_ID_HASH_CACHE = new Map<string, number>();

function getNpcIdHash(id: string): number {
  const cached = NPC_ID_HASH_CACHE.get(id);
  if (cached !== undefined) return cached;
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash += id.charCodeAt(i);
  }
  NPC_ID_HASH_CACHE.set(id, hash);
  return hash;
}

/**
 * NPC 친구들의 자연스러운 배회 이동 + OX 라운드 시 O/X 발판 몰려가기 연출.
 */
export function stepNpcActor(
  npc: NpcActor,
  dtSeconds: number,
  options?: {
    oxChoiceTarget?: "O" | "X" | null;
    rng?: () => number;
  },
): NpcActor {
  const rng = options?.rng ?? Math.random;
  const speed = 78;
  let targetX = npc.targetX;
  let targetY = npc.targetY;
  let waitTimer = npc.waitTimer;

  if (options?.oxChoiceTarget) {
    const pad = options.oxChoiceTarget === "O" ? OX_PAD_O : OX_PAD_X;
    // NPC id 해시 기반 패드 내부 고정 오프셋 (겹침 방지)
    const hash = getNpcIdHash(npc.id);
    targetX = pad.x + 28 + (hash % (pad.width - 56));
    targetY = pad.y + 28 + ((hash * 7) % (pad.height - 56));
    waitTimer = 0;
  } else if (waitTimer > 0) {
    waitTimer = Math.max(0, waitTimer - dtSeconds);
    return { ...npc, vx: 0, vy: 0, waitTimer };
  }

  const dx = targetX - npc.x;
  const dy = targetY - npc.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 6) {
    if (options?.oxChoiceTarget) {
      return { ...npc, x: targetX, y: targetY, vx: 0, vy: 0, waitTimer: 0 };
    }
    // 새 목표 지점 (홈 반경 150px 내)
    const angle = rng() * Math.PI * 2;
    const radius = 45 + rng() * 105;
    const candidateX = Math.max(
      40,
      Math.min(WORLD_WIDTH - 40, npc.homeX + Math.cos(angle) * radius),
    );
    const candidateY = Math.max(
      40,
      Math.min(WORLD_HEIGHT - 40, npc.homeY + Math.sin(angle) * radius),
    );
    return {
      ...npc,
      vx: 0,
      vy: 0,
      targetX: candidateX,
      targetY: candidateY,
      waitTimer: 1.2 + rng() * 1.8,
    };
  }

  const step = Math.min(dist, speed * dtSeconds);
  const moveX = (dx / dist) * step;
  const moveY = (dy / dist) * step;
  const moved = resolvePlayerMovement(
    { x: npc.x, y: npc.y },
    { x: moveX, y: moveY },
    14,
  );

  return {
    ...npc,
    x: moved.x,
    y: moved.y,
    vx: moveX / Math.max(0.001, dtSeconds),
    vy: moveY / Math.max(0.001, dtSeconds),
    targetX,
    targetY,
    waitTimer,
  };
}
