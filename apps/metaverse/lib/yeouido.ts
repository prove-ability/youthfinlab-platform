import {
  OX_ARENA,
  pointInRect,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type Point2D,
  type Rect2D,
  type SpeedBoostPad,
  type TownZoneDef,
  type TownZoneId,
} from "@repo/utils/metaverse";
import type { YeouidoPlace } from "./yeouido-missions";

// The room protocol and the presence fallback share 1920×1280 coordinates.
// Trace landmarks in the original artwork once, including on the grading server.
const sx = WORLD_WIDTH / 1585,
  sy = WORLD_HEIGHT / 992;
function rect(x: number, y: number, width: number, height: number): Rect2D {
  return {
    x: Math.round(x * sx),
    y: Math.round(y * sy),
    width: Math.round(width * sx),
    height: Math.round(height * sy),
  };
}
export const station = { x: 960, y: 929 };
// Horizontal slices follow the perspective and the bevels of each tile.
// Both client highlighting and server grading use these exact vertices.
export const plazaEdges = {
  O: [
    [450, 573, 762],
    [453, 562, 771],
    [461, 554, 777],
    [580, 519, 777],
    [590, 524, 771],
    [595, 542, 755],
  ],
  X: [
    [450, 827, 1017],
    [453, 817, 1030],
    [461, 811, 1037],
    [580, 814, 1075],
    [590, 820, 1069],
    [595, 835, 1051],
  ],
} as const;
export const plazaPads = { O: rect(519, 450, 258, 145), X: rect(811, 450, 264, 145) };

export function padSpan(side: "O" | "X", y: number) {
  const rows = plazaEdges[side];
  const v = y / sy;
  if (v < rows[0][0] || v > rows[rows.length - 1]![0]) return null;
  for (let i = 1; i < rows.length; i++) {
    const [bottom, left, right] = rows[i]!;
    if (v > bottom) continue;
    const [top, a, b] = rows[i - 1]!;
    const t = (v - top) / (bottom - top);
    return { left: (a + (left - a) * t) * sx, right: (b + (right - b) * t) * sx };
  }
  return null;
}

export function financialDistrictPad(point: Point2D) {
  const side = point.x < WORLD_WIDTH / 2 ? "O" : "X";
  const span = padSpan(side, point.y);
  return span && point.x >= span.left && point.x <= span.right ? side : null;
}

export const outline = (side: "O" | "X") => {
  const points = plazaEdges[side];
  return [
    ...points.map(([y, x]) => ({ x: x * sx, y: y * sy })),
    ...points.map(([y, , x]) => ({ x: x * sx, y: y * sy })).reverse(),
  ];
};

// Reuse the five interaction slots. Classroom tools stay accessible from the menu.
export const company: Record<Exclude<TownZoneId, "ox_plaza">, YeouidoPlace> = {
  bank: "bank",
  quiz_center: "securities",
  shop: "insurance",
  my_room: "card",
};
const plaza = rect(508, 434, 578, 181);
export const plazaCenter = { x: plaza.x + plaza.width / 2, y: plaza.y + plaza.height / 2 };
const arenaCenter = { x: OX_ARENA.x + OX_ARENA.width / 2, y: OX_ARENA.y + OX_ARENA.height / 2 };
export const classOxCenter = (city: boolean) => city ? plazaCenter : arenaCenter;
export const plazaSign = { x: 960, y: 535 };

// Include a little touch padding around the label without extending the quiz zone.
export function isPlazaSign(point: Point2D) {
  return Math.abs(point.x - plazaSign.x) <= 48 && Math.abs(point.y - plazaSign.y) <= 22;
}

export const districtZones: readonly TownZoneDef[] = [
  {
    id: "ox_plaza",
    label: "OX 광장",
    subtitle: "정답으로 걸어가세요",
    emoji: "🏆",
    color: "#2476c8",
    rect: plaza,
    triggerRect: plaza,
  },
  {
    id: "bank",
    label: "은행",
    subtitle: "돈 모으기",
    emoji: "🏦",
    color: "#167950",
    rect: rect(68, 174, 420, 258),
    triggerRect: rect(221, 421, 133, 66),
  },
  {
    id: "quiz_center",
    label: "증권사",
    subtitle: "돈 불리기",
    emoji: "📈",
    color: "#147b73",
    rect: rect(1090, 200, 445, 240),
    triggerRect: rect(1232, 421, 156, 66),
  },
  {
    id: "shop",
    label: "보험사",
    subtitle: "돈 지키기",
    emoji: "🛡️",
    color: "#2563ae",
    rect: rect(0, 474, 374, 327),
    triggerRect: rect(122, 783, 149, 81),
  },
  {
    id: "my_room",
    label: "카드사",
    subtitle: "돈 쓰기",
    emoji: "💳",
    color: "#b85421",
    rect: rect(1214, 473, 371, 327),
    triggerRect: rect(1340, 784, 168, 81),
  },
];
export const districtBoosts: readonly SpeedBoostPad[] = [
  { id: "west", rect: rect(448, 535, 40, 36), direction: "up" },
  { id: "east", rect: rect(1101, 535, 40, 36), direction: "up" },
  { id: "south", rect: rect(772, 611, 40, 36), direction: "up" },
];
export const districtWalls = [
  rect(0, 0, 1585, 245),
  // The riverside path narrows beyond the two sculptures.
  rect(0, 237, 748, 159),
  rect(842, 237, 743, 159),
  rect(0, 380, 485, 49),
  rect(1097, 380, 488, 49),
  rect(0, 488, 388, 139),
  rect(0, 618, 353, 178),
  rect(1198, 488, 387, 139),
  rect(1226, 618, 359, 178),
  // Planted islands, station roof and foreground trees.
  rect(438, 633, 105, 164),
  rect(532, 683, 143, 66),
  rect(512, 737, 74, 60),
  rect(1046, 633, 104, 164),
  rect(911, 683, 144, 66),
  rect(1001, 737, 61, 60),
  rect(684, 749, 225, 200),
  rect(636, 808, 316, 141),
  rect(569, 855, 462, 94),
  rect(0, 849, 294, 143),
  rect(0, 909, 418, 83),
  rect(551, 920, 497, 72),
  rect(1286, 849, 299, 143),
  rect(1169, 914, 416, 78),
  rect(0, 0, 33, 992),
  rect(1552, 0, 33, 992),
];
export function districtAt(x: number, y: number) {
  return districtZones.find(
    (z) => pointInRect({ x, y }, z.rect) || pointInRect({ x, y }, z.triggerRect),
  );
}
export const districtActive = (point: Point2D) =>
  districtZones.find((z) => pointInRect(point, z.triggerRect))?.id ?? null;
