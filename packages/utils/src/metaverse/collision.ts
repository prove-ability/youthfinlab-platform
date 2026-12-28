/**
 * @file 2D RPG 학교 캠퍼스(1920×1280) 맵 좌표: 2F 체육관 OX 아레나·교실동 ↔ 3개 계단 ↔ 1F 학교 운동장·매점·동아리실.
 */
import type {
  CampusStaircase,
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
export const BASE_PLAYER_SPEED = 240; // px/sec
export const BICYCLE_SPEED_MULTIPLIER = 1.45;
export const SPEED_PAD_MULTIPLIER = 1.55;

/** 2층(체육관·교실동)과 1층(학교 운동장·매점·동아리실)을 나누는 계단 경계선 Y 좌표 */
export const CAMPUS_UPPER_FLOOR_Y = 470;

export const PLAYER_SPAWN: Point2D = { x: 960, y: 690 };

/**
 * 1층 운동장 ↔ 2층 체육관·교실동을 연결하는 3개의 실제 보행 가능 계단.
 */
export const CAMPUS_STAIRCASES: readonly CampusStaircase[] = [
  {
    id: "stairs-west",
    label: "서쪽 계단 (교실동 ↔ 매점)",
    rect: { x: 240, y: 425, width: 112, height: 96 },
  },
  {
    id: "stairs-center",
    label: "중앙 대계단 (체육관 ↔ 운동장)",
    rect: { x: 888, y: 425, width: 144, height: 96 },
  },
  {
    id: "stairs-east",
    label: "동쪽 계단 (학생은행 ↔ 동아리실)",
    rect: { x: 1568, y: 425, width: 112, height: 96 },
  },
];

/**
 * 5대 학교 캠퍼스 인터랙션 구역.
 */
export const TOWN_ZONES: readonly TownZoneDef[] = [
  {
    id: "ox_plaza",
    label: "2F 체육관 · OX 아레나",
    subtitle: "체육관 농구코트 O / X 존으로 이동해 퀴즈를 풀어요!",
    rect: { x: 680, y: 65, width: 560, height: 265 },
    triggerRect: { x: 680, y: 65, width: 560, height: 285 },
    color: "#2563eb",
    emoji: "🏀",
  },
  {
    id: "quiz_center",
    label: "2F 금융 교실",
    subtitle: "선생님과 함께하는 단답형 금융 퀴즈 교실",
    rect: { x: 160, y: 120, width: 270, height: 170 },
    triggerRect: { x: 195, y: 275, width: 200, height: 68 },
    color: "#7c3aed",
    emoji: "🏫",
  },
  {
    id: "bank",
    label: "2F 학생 중앙은행",
    subtitle: "저축·목표 저축·일일 이자 정산",
    rect: { x: 1490, y: 120, width: 270, height: 170 },
    triggerRect: { x: 1525, y: 275, width: 200, height: 68 },
    color: "#059669",
    emoji: "🏦",
  },
  {
    id: "shop",
    label: "1F 학교 매점 · 상점",
    subtitle: "경제 도구(자산) & 마이룸 인테리어 가구",
    rect: { x: 160, y: 810, width: 275, height: 170 },
    triggerRect: { x: 195, y: 755, width: 205, height: 68 },
    color: "#d97706",
    emoji: "🏪",
  },
  {
    id: "my_room",
    label: "1F 동아리실 · 마이룸",
    subtitle: "방 꾸미기 · 거래 내역서 · 금융 성향 리포트",
    rect: { x: 1485, y: 810, width: 275, height: 170 },
    triggerRect: { x: 1520, y: 755, width: 205, height: 68 },
    color: "#db2777",
    emoji: "🏠",
  },
];

/**
 * 2F 체육관 농구코트 내부 O / X 존.
 */
export const OX_PAD_O: Rect2D = { x: 722, y: 132, width: 210, height: 166 };
export const OX_PAD_X: Rect2D = { x: 988, y: 132, width: 210, height: 166 };

/**
 * 1층 운동장 및 2층 복도 스피드 부스트 패드.
 */
export const SPEED_BOOST_PADS: readonly SpeedBoostPad[] = [
  {
    id: "boost-north",
    rect: { x: 932, y: 365, width: 56, height: 48 },
    direction: "up",
  },
  {
    id: "boost-west",
    rect: { x: 560, y: 590, width: 56, height: 56 },
    direction: "left",
  },
  {
    id: "boost-east",
    rect: { x: 1304, y: 590, width: 56, height: 56 },
    direction: "right",
  },
  {
    id: "boost-south",
    rect: { x: 932, y: 845, width: 56, height: 56 },
    direction: "down",
  },
];

/**
 * 학교 캠퍼스 곳곳에 숨겨진 6개 금융 보물 포인트.
 */
export const TOWN_DISCOVERY_SPOTS: readonly TownDiscoverySpot[] = [
  {
    id: "spot-plaza-fountain",
    title: "운동장 조회대의 선저축 비밀",
    tip: "용돈을 받으면 쓰기 전에 30%부터 학생은행에 저축하는 '선저축 후소비'가 부자의 첫걸음이에요!",
    emoji: "🚩",
    x: 960,
    y: 550,
    district: "1F 중앙 운동장",
  },
  {
    id: "spot-west-pond",
    title: "학교 연못의 비상금 지혜",
    tip: "갑작스러운 비나 준비물 지출에 대비해 현금 일부를 비상금으로 남겨 두면 당황하지 않아요.",
    emoji: "🦆",
    x: 420,
    y: 620,
    district: "1F 서쪽 생태 연못",
  },
  {
    id: "spot-academy-garden",
    title: "2층 교실 복도의 72 법칙",
    tip: "72를 연 이자율(%)로 나누면 복리로 원금이 2배가 되는 기간을 빠르게 계산할 수 있어요!",
    emoji: "📜",
    x: 530,
    y: 235,
    district: "2F 금융 교실 복도",
  },
  {
    id: "spot-bank-vault",
    title: "학생은행 황금저금통 꿀팁",
    tip: "학교 매점의 '황금 저금통'을 보유하면 은행 일일 이자율이 영구적으로 +3%p 올라가요!",
    emoji: "🪙",
    x: 1385,
    y: 235,
    district: "2F 학생 중앙은행 앞",
  },
  {
    id: "spot-shop-alley",
    title: "매점 앞 10초 멈춤 법칙",
    tip: "'오늘만 특가!' 문구를 봐도 10초만 멈춰서 '지금 꼭 필요한가?' 생각하면 충동구매가 확 줄어요.",
    emoji: "🏷️",
    x: 530,
    y: 930,
    district: "1F 학교 매점 산책로",
  },
  {
    id: "spot-south-park",
    title: "교정 벚꽃 공원의 목표 저축 나무",
    tip: "갖고 싶은 큰 아이템은 포기하지 말고 은행에서 '목표 저축'을 정해 이자와 함께 모아 보세요!",
    emoji: "🌸",
    x: 960,
    y: 1125,
    district: "1F 남쪽 교정 공원",
  },
];

/**
 * 걸어서 통과할 수 없는 고체 건물 벽체 및 2층/1층 난간(계단 3곳은 개방).
 */
export const SOLID_OBSTACLES: readonly Rect2D[] = [
  // 2F 금융 교실 본체
  { x: 160, y: 120, width: 270, height: 150 },
  // 2F 학생 중앙은행 본체
  { x: 1490, y: 120, width: 270, height: 150 },
  // 1F 학교 매점 본체
  { x: 160, y: 828, width: 275, height: 152 },
  // 1F 동아리실 마이룸 본체
  { x: 1485, y: 828, width: 275, height: 152 },
  // 2F ↔ 1F 층간 난간 벽체 (서쪽/중앙/동쪽 계단 3곳은 완전히 뚫려 있음!)
  { x: 0, y: 454, width: 234, height: 28 },
  { x: 358, y: 454, width: 524, height: 28 },
  { x: 1038, y: 454, width: 524, height: 28 },
  { x: 1686, y: 454, width: 234, height: 28 },
  // 1F 서쪽 생태 연못 (중앙 나무 다리 y: 585..655는 통과 가능)
  { x: 255, y: 505, width: 120, height: 74 },
  { x: 255, y: 660, width: 120, height: 86 },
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

export function getCampusFloor(y: number): "2F" | "1F" {
  return y < CAMPUS_UPPER_FLOOR_Y ? "2F" : "1F";
}

export function detectStaircase(pos: Point2D): CampusStaircase | null {
  for (const stair of CAMPUS_STAIRCASES) {
    if (pointInRect(pos, stair.rect)) return stair;
  }
  return null;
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
      name: "Owen",
      x: 820,
      y: 220,
      vx: 0,
      vy: 0,
      color: "#2563eb",
      homeX: 820,
      homeY: 220,
      targetX: 1060,
      targetY: 220,
      waitTimer: 0.4,
      greeting: "2층 체육관 OX 퀴즈 같이 풀자!",
    },
    {
      id: "npc-jiwon",
      name: "Lily",
      x: 1085,
      y: 235,
      vx: 0,
      vy: 0,
      color: "#ec4899",
      homeX: 1085,
      homeY: 225,
      targetX: 865,
      targetY: 205,
      waitTimer: 0.9,
      greeting: "연속 정답하면 용돈 보너스가 붙어!",
    },
    {
      id: "npc-haneul",
      name: "Mia",
      // 최대 130px까지 배회해도 운동장 중앙의 플레이어와 이름표를 가리지 않는다.
      x: 790,
      y: 660,
      vx: 0,
      vy: 0,
      color: "#10b981",
      homeX: 670,
      homeY: 660,
      targetX: 670,
      targetY: 685,
      waitTimer: 1.1,
      greeting: "중앙 계단 올라가면 바로 체육관이야!",
    },
    {
      id: "npc-seojun",
      name: "Jay",
      x: 495,
      y: 720,
      vx: 0,
      vy: 0,
      color: "#d97706",
      homeX: 480,
      homeY: 730,
      targetX: 350,
      targetY: 775,
      waitTimer: 0.5,
      greeting: "매점에서 자전거 사면 운동장 엄청 빨라져!",
    },
    {
      id: "npc-yuna",
      name: "Zoe",
      x: 1380,
      y: 355,
      vx: 0,
      vy: 0,
      color: "#7c3aed",
      homeX: 1390,
      homeY: 355,
      targetX: 1550,
      targetY: 340,
      waitTimer: 0.7,
      greeting: "2층 학생은행에 저축하면 매일 이자가 붙어!",
    },
    {
      id: "npc-doyoon",
      name: "Ella",
      x: 960,
      y: 1020,
      vx: 0,
      vy: 0,
      color: "#f43f5e",
      homeX: 960,
      homeY: 1025,
      targetX: 1080,
      targetY: 1080,
      waitTimer: 0.3,
      greeting: "좌측 하단에서 아바타 무료로 꾸밀 수 있대!",
    },
    {
      id: "npc-chaewon",
      name: "Noah",
      x: 440,
      y: 355,
      vx: 0,
      vy: 0,
      color: "#0ea5e9",
      homeX: 420,
      homeY: 355,
      targetX: 310,
      targetY: 340,
      waitTimer: 0.8,
      greeting: "2층 금융 교실 단답 퀴즈 도전해 봐!",
    },
    {
      id: "npc-siwoo",
      name: "Pip",
      x: 1410,
      y: 750,
      vx: 0,
      vy: 0,
      color: "#4338ca",
      homeX: 1420,
      homeY: 750,
      targetX: 1560,
      targetY: 775,
      waitTimer: 0.6,
      greeting: "동아리실에서 리포트 카드 이미지로 뽑았어!",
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
 * NPC 친구들의 자연스러운 배회 이동 + OX 라운드 시 체육관 O/X 존 몰려가기 연출.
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
    const angle = rng() * Math.PI * 2;
    const radius = 40 + rng() * 90;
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
