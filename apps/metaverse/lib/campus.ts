import {
  CAMPUS_STAIRCASES,
  OX_ARENA,
  OX_PAD_O,
  OX_PAD_X,
  SPEED_BOOST_PADS,
  TOWN_ZONES,
  WEST_BRIDGE,
  type Rect2D,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  type TownDiscoverySpot,
  type TownZoneId,
} from "@repo/utils/metaverse";

type Zone = (typeof TOWN_ZONES)[number];
type Pen = CanvasRenderingContext2D;

// The same coordinates, entrances and NPCs serve both versions of the campus.
const adultZoneNames: Record<TownZoneId, string> = {
  ox_plaza: "2F OX 아레나",
  quiz_center: "2F 금융 퀴즈 센터",
  bank: "2F 핀플레이 중앙은행",
  shop: "1F 라이프스타일 숍",
  my_room: "1F 마이룸",
};
const adultZones = TOWN_ZONES.map((zone) => ({ ...zone, label: adultZoneNames[zone.id] }));

export function campusZones(adult: boolean) {
  return adult ? adultZones : TOWN_ZONES;
}

export const adultGreetings: Record<string, string> = {
  "npc-minsu": "2층 OX 아레나에서 함께 풀어 볼까요?",
  "npc-jiwon": "연속 정답에는 추가 보상이 있습니다.",
  "npc-haneul": "중앙 계단 위가 OX 아레나예요.",
  "npc-seojun": "숍에서 자전거를 사면 더 빠르게 이동할 수 있어요.",
  "npc-yuna": "2층 은행에서 게임 속 이자를 확인해 보세요.",
  "npc-doyoon": "화면 아래에서 캐릭터를 꾸밀 수 있어요.",
  "npc-chaewon": "2층 금융 퀴즈 센터에서 단답형에 도전해 보세요.",
  "npc-siwoo": "마이룸에서 금융 리포트를 저장해 보세요.",
};

const adultDiscoveries: Record<string, Pick<TownDiscoverySpot, "title" | "tip" | "district">> = {
  "spot-plaza-fountain": {
    title: "급여일의 예산 계획",
    tip: "급여에서 고정비와 저축 목표액을 먼저 빼면 이번 달에 쓸 수 있는 금액은 얼마인가요?",
    district: "1F 중앙 운동장",
  },
  "spot-west-pond": {
    title: "예상 밖의 지출",
    tip: "이번 달 수리비가 생겼다고 가정하고, 비상금으로 얼마를 충당할 수 있을지 계산해 보세요.",
    district: "1F 서쪽 연못",
  },
  "spot-academy-garden": {
    title: "투자 비중 점검",
    tip: "두 펀드에 같은 금액을 투자했습니다. A사 주식이 각 펀드의 10%와 30%라면, 전체 투자액에서 A사가 차지하는 비중은 20%입니다.",
    district: "2F 금융 퀴즈 센터 앞",
  },
  "spot-bank-vault": {
    title: "게임 속 금리 비교",
    tip: "라이프스타일 숍의 황금 저금통은 게임 속 금리를 3%p 높여 줍니다. 구매 비용과 추가 이자를 비교해 보세요.",
    district: "2F 핀플레이 중앙은행 앞",
  },
  "spot-shop-alley": {
    title: "할인과 예산",
    tip: "할인된 금액보다 실제 결제할 금액에 집중해 보세요. 이번 달 지출 계획에 포함된 구매인가요?",
    district: "1F 라이프스타일 숍 앞",
  },
  "spot-south-park": {
    title: "목표 금액 나누기",
    tip: "이사 비용 120만 원을 6개월 동안 모으려면 매달 얼마를 저축해야 할까요? 은행에서 목표를 정해 보세요.",
    district: "1F 남쪽 공원",
  },
};

export function campusDiscovery(spot: TownDiscoverySpot, adult: boolean) {
  const copy = adult && adultDiscoveries[spot.id];
  return copy ? { ...spot, ...copy } : spot;
}

// The roof rises above the walk blocker. Only pointer hit testing uses its projected extent.
function signY(zone: Zone) {
  return zone.id === "ox_plaza" ? OX_ARENA.y + 24 : zone.rect.y < 500 ? 41 : 766;
}

export function campusZoneAt(x: number, y: number, adult = false) {
  return campusZones(adult).find((zone) => {
    const r = zone.rect;
    const dx = Math.abs(x - r.x - r.width / 2);
    if (zone.id !== "ox_plaza") {
      const entrance = zone.triggerRect;
      if (dx <= 35 && Math.abs(y - entrance.y - entrance.height / 2) <= 11) return true;
      if (dx <= 100 && Math.abs(y - signY(zone)) <= 17) return true;
    }
    const roofTop = zone.rect.y < 500 ? 70 : r.y;
    return (
      dx <= r.width / 2 && y >= Math.min(roofTop, r.y) && y <= r.y + r.height + (r.y > 500 ? 24 : 0)
    );
  });
}

function tile(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string | CanvasGradient,
  stroke?: string,
  width = 1,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

function paintSign(c: Pen, zone: Zone, active: boolean) {
  const y = signY(zone);
  const x = zone.rect.x + zone.rect.width / 2;
  const label = zone.label.slice(3);
  c.font = "800 15px Pretendard, 'Malgun Gothic', sans-serif";
  const w = Math.ceil(c.measureText(label).width) + 59;
  c.save();
  c.translate(Math.round(x - w / 2), y);
  c.shadowColor = "#11244250";
  c.shadowBlur = 6;
  c.shadowOffsetY = 4;
  tile(c, 0, -16, w, 32, 16, active ? "#fff4c5" : "#fffef3", active ? "#ffcb60" : "#ffffff", 2);
  c.shadowColor = "transparent";
  tile(c, 3, -13, 36, 26, 14, zone.color);
  c.fillStyle = "#16334b";
  c.fillText(label, w / 2 + 17, 1);
  c.font = "900 14px Arial";
  c.fillStyle = "white";
  c.fillText(zone.label.slice(0, 2), 21, 1);
  c.restore();
}

// Cache the stationary floor artwork independently from labels and the selected pad.
// The overview and the main camera both use the same world-space layer.
function cacheLayer(bounds: Rect2D, paint: (c: Pen) => void) {
  let canvas: HTMLCanvasElement | undefined;
  const { x, y, width, height } = bounds;
  return (c: Pen) => {
    if (!canvas) {
      const layer = document.createElement("canvas");
      layer.width = (width + 24) * 2;
      layer.height = (height + 24) * 2;
      const pen = layer.getContext("2d");
      if (!pen) return paint(c);
      pen.scale(2, 2);
      pen.translate(12 - x, 12 - y);
      paint(pen);
      canvas = layer;
    }
    c.drawImage(canvas, x - 12, y - 12, width + 24, height + 24);
  };
}

function shade(c: Pen, y: number, height: number, light: string, dark: string) {
  const g = c.createLinearGradient(0, y, 0, y + height);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  return g;
}

const courts = [
  { letter: "O", pad: OX_PAD_O, light: "#53c5ff", deep: "#2874d2", edge: "#13539b" },
  { letter: "X", pad: OX_PAD_X, light: "#ff9975", deep: "#e94e58", edge: "#b63748" },
] as const;

function courtMark(c: Pen, court: (typeof courts)[number], active: boolean, small = false) {
  const { letter, pad, edge } = court;
  c.save();
  if (small) {
    c.scale(0.21, 0.21);
    c.globalAlpha = 0.86;
  } else {
    c.translate(pad.x + pad.width / 2, pad.y + pad.height / 2);
    c.shadowColor = edge;
    c.shadowOffsetY = 5;
  }
  c.scale(1, 0.85);
  c.lineCap = "round";
  c.strokeStyle = active ? "#fff28e" : "#fffef8";
  c.lineWidth = 24;
  c.beginPath();
  if (letter === "O") c.arc(0, 0, 62, 0, 2 * Math.PI);
  else {
    c.moveTo(-52, -52);
    c.lineTo(52, 52);
    c.moveTo(52, -52);
    c.lineTo(-52, 52);
  }
  c.stroke();
  c.restore();
}

const drawCourt = cacheLayer(OX_ARENA, (c) => {
  const { x, y, width: w, height: h } = OX_ARENA;
  c.save();
  tile(c, x, y + 8, w, h, 32, "#382c2066");
  tile(c, x, y + 4, w, h, 32, "#c99058");
  tile(c, x, y, w, h, 32, shade(c, y, h, "#214f76", "#448ea7"), "#fff5d6", 5);
  tile(c, x + 13, y + 44, w - 26, h - 55, 20, "#ffc681", "#fff7cf", 2);
  const mid = x + w / 2;
  // Wood planks run continuously across the two teams and the neutral lane.
  for (let row = 0; row < 20; row++) {
    const py = OX_PAD_O.y + row * 16;
    c.fillStyle = row % 2 ? "#c5732e30" : "#fff9cb35";
    c.fillRect(mid - 36, py, 72, 16);
    c.fillStyle = "#a3582540";
    c.fillRect(mid - 36, py, 72, 1);
    c.fillRect(mid - 32 + ((row * 39) % 64), py, 1, 16);
  }
  c.fillStyle = "#fff7dddb";
  c.fillRect(mid - 1.5, OX_PAD_O.y - 7, 3, OX_PAD_O.height + 12);
  for (const court of courts) {
    const { pad, light, deep, edge, letter } = court;
    const { x: px, y: py, width, height } = pad;
    const cx = px + width / 2;
    const cy = py + height / 2;
    tile(c, px, py + 3, width, height, 14, edge);
    tile(c, px, py, width, height, 14, shade(c, py, height, light, deep), "#fffde6", 3);
    c.save();
    c.clip();
    for (let row = 0; row < 20; row++) {
      const top = py + row * 16;
      c.fillStyle = row % 2 ? "#ffffff0d" : "#091b5906";
      c.fillRect(px, top, width, 16);
      c.fillStyle = "#08345d17";
      c.fillRect(px, top, width, 1);
      for (let i = (row * 53) % 107; i < width; i += 107) {
        c.fillRect(px + i, top, 1, 16);
      }
    }
    tile(c, px + 11, py + 11, width - 22, height - 22, 7, "#ffffff05", "#ffffff77", 2);
    // Mirrored key and three-point arc on the outside of each half.
    c.translate(letter === "O" ? px + 11 : px + width - 11, cy);
    c.scale(letter === "O" ? 1 : -1, 1);
    c.strokeStyle = "#ffffff66";
    c.beginPath();
    c.ellipse(0, 0, 105, 128, 0, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    tile(c, 0, -48, 58, 96, 1, "#10245813", "#ffffff66", 2);
    c.restore();
    c.fillStyle = "#ffffff17";
    c.strokeStyle = "#ffffff40";
    c.beginPath();
    c.ellipse(cx, cy, 96, 81, 0, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    courtMark(c, court, false);
    // A portrait viewport may see neither center emblem when entering via the stairs.
    for (const y of [py + 42, py + height - 42]) {
      c.save();
      c.translate(letter === "O" ? px + width - 45 : px + 45, y);
      courtMark(c, court, false, true);
      c.restore();
    }
    // Checkered team bands sit above the walkable area.
    tile(c, cx - 176, y + 13, 352, 19, 10, "#122e4d99");
    for (let i = 0; i < 29; i++) {
      c.fillStyle = i % 2 ? light : "#fff3c9";
      c.fillRect(cx - 159 + i * 11, y + 16 + (i % 2) * 6, 11, 6);
    }
  }
  c.restore();
});

const drawBridge = cacheLayer(WEST_BRIDGE, (c) => {
  const { x, y, width: w, height: h } = WEST_BRIDGE;
  tile(c, x - 1, y + 4, w + 2, h, 4, "#432e1e66");
  tile(c, x, y, w, h, 4, "#97542b");
  for (let i = 0; i < 7; i++) {
    const py = y + 1 + i * 13;
    tile(c, x, py, w, 12.5, 2, shade(c, py, 13, "#ffcb7e", "#e7984e"));
  }
  for (const px of [x, x + w]) {
    tile(c, px - 3, y, 6, h - 4, 3, "#ac5727", "#743615", 1);
    for (const py of [y, y + h / 2, y + h - 6]) {
      tile(c, px - 5, py - 5, 10, 12, 4, "#a25025");
      tile(c, px - 5, py - 7, 10, 7, 4, "#ffd17a", "#bf712e", 1);
    }
  }
});

export function drawCampusArena(c: Pen) {
  drawCourt(c);
  drawBridge(c);
}

export function speedTiles(c: Pen, t: number, pads = SPEED_BOOST_PADS) {
  const rotations = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
  for (const { rect, direction } of pads) {
    c.save();
    c.translate(rect.x + rect.width / 2, rect.y + rect.height / 2);
    tile(c, -23, -19, 46, 43, 13, "#1c4e80", "#193a634d", 2);
    const g = c.createLinearGradient(0, -21, 0, 21);
    g.addColorStop(0, "#66dfff");
    g.addColorStop(1, "#2871cf");
    tile(c, -23, -23, 46, 43, 13, g, "#fffadd", 2.2);
    c.rotate(rotations[direction]);
    c.lineWidth = 4.3;
    for (let i = -1; i <= 1; i++) {
      c.strokeStyle = i === -1 ? "#fffccd" : "white";
      c.globalAlpha = t === 0 ? 1 : 0.75 + 0.25 * Math.cos(t / 180 + i * 1.5);
      c.beginPath();
      c.moveTo(-10, 3 + i * 9);
      c.lineTo(0, -4 + i * 9);
      c.lineTo(10, 3 + i * 9);
      c.stroke();
    }
    c.restore();
  }
}

export function drawCampusDetails(
  c: Pen,
  t: number,
  zoneId: TownZoneId | null,
  pad: "O" | "X" | null,
  hover: TownZoneId | null,
  baked: boolean,
  adult = false,
) {
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineCap = "round";
  c.lineJoin = "round";
  drawCampusArena(c);
  const selected = courts.find((court) => court.letter === pad);
  if (selected) {
    const { x, y, width, height } = selected.pad;
    tile(c, x, y, width, height, 14, "#ffffcd1c", "#fff28e", 6);
    courtMark(c, selected, true);
  }
  speedTiles(c, t);
  for (const zone of campusZones(adult)) {
    const active = zoneId === zone.id || hover === zone.id;
    if (zone.id !== "ox_plaza") {
      const r = zone.triggerRect;
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      tile(c, x - 35, y - 9, 70, 20, 10, "#58453480");
      tile(c, x - 35, y - 11, 70, 20, 10, active ? zone.color : "#26445c", "#fff9df", 1.6);
      c.font = "700 12px Pretendard, 'Malgun Gothic', sans-serif";
      c.fillStyle = "#fff";
      c.fillText("▲  입구", x, y);
    }
    if (baked || zone.id === "ox_plaza") paintSign(c, zone, active);
  }
  if (baked) {
    for (const stair of CAMPUS_STAIRCASES) {
      const { x, y, width } = stair.rect;
      const cx = x + width / 2;
      tile(c, cx - 28, y + 10, 56, 19, 9, "#244252dc", "#fff5cf", 1);
      c.fillStyle = "#fffdf4";
      c.font = "bold 12px Arial";
      c.fillText("▲ 2F", cx, y + 20);
    }
    // Faint glints around the bridge and water jets. A zero time freezes reduced motion.
    for (const [x, y] of [
      [284, 701],
      [360, 556],
      [1578, 636],
      [1661, 658],
      [606, 1161],
      [682, 1163],
    ] as const) {
      const r = 2.9 + Math.sin(t / 300 + x) * 2;
      c.fillStyle = "#fff";
      c.beginPath();
      c.ellipse(x, y, 1, r * 1.3, 0, 0, Math.PI * 2);
      c.ellipse(x, y, r, 0.8, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

// Read a small, immutable depth map once. A missing or unreadable mask never blocks play.
export function loadCampusDepth(onReady: (pixels: Uint8ClampedArray) => void) {
  const depth = new Image();
  depth.onload = () => {
    if (depth.naturalWidth !== WORLD_WIDTH / 2 || depth.naturalHeight !== WORLD_HEIGHT / 2) return;
    const canvas = document.createElement("canvas");
    canvas.width = depth.naturalWidth;
    canvas.height = depth.naturalHeight;
    const pen = canvas.getContext("2d");
    if (!pen) return;
    try {
      pen.drawImage(depth, 0, 0);
      // Old trees, benches and hoops were baked into the depth image.
      // They must not reappear on top of players in the extended arena.
      const { x, y, width, height } = OX_ARENA;
      pen.clearRect(x / 2, y / 2, width / 2, height / 2);
      onReady(pen.getImageData(0, 0, canvas.width, canvas.height).data);
    } catch {
      // A cross-origin asset host may prohibit pixel access.
    }
  };
  depth.src = "/campus/finplay-depth.png";
  return () => {
    depth.onload = null;
  };
}

export interface CampusForegroundMask {
  depth: Uint8ClampedArray;
  left: number;
  right: number;
  top: number;
  bottom: number;
  threshold: number;
  path: Path2D | null;
}

// One world-space mask per actor, including empty masks in open areas.
// Camera movement changes only the canvas transform, not these coordinates.
function campusForegroundMask(
  depth: Uint8ClampedArray,
  x: number,
  foot: number,
  jump: number,
  previous?: CampusForegroundMask,
): CampusForegroundMask {
  const stride = WORLD_WIDTH / 2;
  const left = Math.max(0, Math.floor((x - 42) / 2)),
    right = Math.min(stride, Math.ceil((x + 42) / 2));
  const top = Math.max(0, Math.floor((foot - jump - 88) / 2)),
    bottom = Math.min(WORLD_HEIGHT / 2, Math.ceil((foot + 6) / 2));
  // Depth samples are integers representing six world units each.
  const threshold = Math.floor((foot + 2) / 6);
  if (
    previous?.depth === depth &&
    previous.left === left && previous.right === right &&
    previous.top === top && previous.bottom === bottom &&
    previous.threshold === threshold
  ) return previous;

  let path: Path2D | null = null;
  for (let row = top; row < bottom; row++) {
    const offset = row * stride;
    let i = left;
    while (i < right) {
      // Skip clear pixels, then add the entire foreground run in one rectangle.
      while (i < right && depth[4 * (offset + i)]! <= threshold) i++;
      if (i === right) break;
      const start = i++;
      while (i < right && depth[4 * (offset + i)]! > threshold) i++;
      path ??= new Path2D();
      path.rect(start * 2, row * 2, (i - start) * 2, 2);
    }
  }
  return { depth, left, right, top, bottom, threshold, path };
}

// Only cover the part of each actor behind scenery. Keep faces and names readable.
export function drawCampusForeground(
  c: Pen,
  art: HTMLImageElement,
  depth: Uint8ClampedArray,
  x: number,
  foot: number,
  jump: number,
  isPlayer: boolean,
  previous?: CampusForegroundMask,
) {
  const mask = campusForegroundMask(depth, x, foot, jump, previous);
  const { left, right, top, bottom, path } = mask;
  if (!path) return mask;
  c.save();
  c.clip(path);
  c.globalAlpha = isPlayer ? 0.49 : 0.68;
  c.drawImage(
    art,
    left * 4,
    top * 4,
    (right - left) * 4,
    (bottom - top) * 4,
    left * 2,
    top * 2,
    (right - left) * 2,
    (bottom - top) * 2,
  );
  c.restore();
  return mask;
}
