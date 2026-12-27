/**
 * @file 2D 탑다운 메타버스 타운 맵 좌표, 충돌 감지, 5대 구역 판정, NPC 이동 AI 순수 유틸.
 */
import type { NpcActor, Point2D, Rect2D, TownZoneDef, TownZoneId } from "./types";

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 640;
export const PLAYER_RADIUS = 16;
export const BASE_PLAYER_SPEED = 185; // px/sec
export const BICYCLE_SPEED_MULTIPLIER = 1.45;

export const PLAYER_SPAWN: Point2D = { x: 480, y: 345 };

/**
 * 5대 인터랙션 구역 (건물/광장 영역 + 진입 트리거 영역).
 */
export const TOWN_ZONES: readonly TownZoneDef[] = [
  {
    id: "ox_plaza",
    label: "OX 퀴즈 광장",
    subtitle: "O / X 발판으로 직접 걸어가 정답을 맞혀요!",
    rect: { x: 310, y: 40, width: 340, height: 170 },
    triggerRect: { x: 310, y: 40, width: 340, height: 185 },
    color: "#3b82f6",
    emoji: "⭕",
  },
  {
    id: "quiz_center",
    label: "단답 퀴즈 센터",
    subtitle: "멘토 NPC와 대화하며 단답형 금융 퀴즈 도전!",
    rect: { x: 48, y: 62, width: 200, height: 130 },
    triggerRect: { x: 75, y: 178, width: 146, height: 54 },
    color: "#8b5cf6",
    emoji: "🎓",
  },
  {
    id: "bank",
    label: "유스핀 은행",
    subtitle: "저축·목표 저축·일일 이자 정산",
    rect: { x: 712, y: 62, width: 200, height: 130 },
    triggerRect: { x: 738, y: 178, width: 148, height: 54 },
    color: "#10b981",
    emoji: "🏦",
  },
  {
    id: "shop",
    label: "타운 상점",
    subtitle: "스타일·가구(꾸미기) vs 보험·저금통(자산)",
    rect: { x: 48, y: 440, width: 210, height: 135 },
    triggerRect: { x: 75, y: 400, width: 156, height: 52 },
    color: "#f59e0b",
    emoji: "🛍️",
  },
  {
    id: "my_room",
    label: "마이룸 & 리포트",
    subtitle: "방 꾸미기 · 아바타 · 용돈기입장 · 성향 진단",
    rect: { x: 702, y: 440, width: 210, height: 135 },
    triggerRect: { x: 730, y: 400, width: 156, height: 52 },
    color: "#ec4899",
    emoji: "🏠",
  },
];

/**
 * OX 광장 내부의 O 발판 / X 발판 영역 (아바타가 실제로 서서 정답 선택).
 */
export const OX_PAD_O: Rect2D = { x: 332, y: 82, width: 132, height: 108 };
export const OX_PAD_X: Rect2D = { x: 496, y: 82, width: 132, height: 108 };

/**
 * 걸어서 통과할 수 없는 고체 건물 벽체 (OX 광장은 열린 광장이라 제외).
 */
export const SOLID_OBSTACLES: readonly Rect2D[] = [
  // 퀴즈 센터 본체
  { x: 48, y: 62, width: 200, height: 112 },
  // 유스핀 은행 본체
  { x: 712, y: 62, width: 200, height: 112 },
  // 타운 상점 본체
  { x: 48, y: 458, width: 210, height: 117 },
  // 마이룸 본체
  { x: 702, y: 458, width: 210, height: 117 },
  // 중앙 분수대 장식
  { x: 448, y: 500, width: 64, height: 64 },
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

export function createInitialNpcs(): NpcActor[] {
  return [
    {
      id: "npc-minsu",
      name: "민수",
      x: 380,
      y: 135,
      vx: 0,
      vy: 0,
      color: "#60a5fa",
      homeX: 390,
      homeY: 140,
      targetX: 540,
      targetY: 140,
      waitTimer: 0.4,
    },
    {
      id: "npc-jiwon",
      name: "지원",
      x: 545,
      y: 155,
      vx: 0,
      vy: 0,
      color: "#f472b6",
      homeX: 545,
      homeY: 145,
      targetX: 395,
      targetY: 130,
      waitTimer: 0.9,
    },
    {
      id: "npc-haneul",
      name: "하늘",
      x: 430,
      y: 295,
      vx: 0,
      vy: 0,
      color: "#34d399",
      homeX: 430,
      homeY: 300,
      targetX: 560,
      targetY: 310,
      waitTimer: 1.2,
    },
    {
      id: "npc-seojun",
      name: "서준",
      x: 295,
      y: 370,
      vx: 0,
      vy: 0,
      color: "#fbbf24",
      homeX: 300,
      homeY: 370,
      targetX: 210,
      targetY: 380,
      waitTimer: 0.5,
    },
    {
      id: "npc-yuna",
      name: "유나",
      x: 640,
      y: 350,
      vx: 0,
      vy: 0,
      color: "#a78bfa",
      homeX: 640,
      homeY: 350,
      targetX: 740,
      targetY: 330,
      waitTimer: 0.7,
    },
    {
      id: "npc-doyoon",
      name: "도윤",
      x: 475,
      y: 165,
      vx: 0,
      vy: 0,
      color: "#fb7185",
      homeX: 475,
      homeY: 140,
      targetX: 370,
      targetY: 120,
      waitTimer: 0.2,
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
  const speed = 68;
  let targetX = npc.targetX;
  let targetY = npc.targetY;
  let waitTimer = npc.waitTimer;

  if (options?.oxChoiceTarget) {
    const pad = options.oxChoiceTarget === "O" ? OX_PAD_O : OX_PAD_X;
    // NPC id 해시 기반 패드 내부 고정 오프셋 (겹침 방지, 해시 캐시로 매 프레임 할당 제거)
    const hash = getNpcIdHash(npc.id);
    targetX = pad.x + 24 + (hash % (pad.width - 48));
    targetY = pad.y + 24 + ((hash * 7) % (pad.height - 48));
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
    // 새 목표 지점 (홈 반경 110px 내)
    const angle = rng() * Math.PI * 2;
    const radius = 35 + rng() * 75;
    const candidateX = Math.max(40, Math.min(WORLD_WIDTH - 40, npc.homeX + Math.cos(angle) * radius));
    const candidateY = Math.max(40, Math.min(WORLD_HEIGHT - 40, npc.homeY + Math.sin(angle) * radius));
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
