import type { ClassMessage } from "./classroom";
import { districtWalls, financialDistrictPad, padSpan, plazaCenter, plazaPads, plazaSign } from "./yeouido";
import {
  clearCampusPath, detectOxPad, getCampusFloor, OX_ARENA, OX_PAD_O, OX_PAD_X, PLAYER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH,
  type ClassmatePresenceDto, type EquippedCosmetics, type Point2D,
} from "@repo/utils/metaverse";

interface BubbleView {
  positions: ReadonlyMap<string, Point2D>;
  player: Point2D;
  x: number;
  y: number;
  width: number;
  height: number;
}

// Match the 10.5px canvas font, including padding and a little room for motion.
const bubbleRadius = (text: string) => Math.min(108, 12 + text.length * 6);
export function bubbleCenter(screenX: number, width: number, text: string) {
  const radius = bubbleRadius(text);
  return Math.max(radius, Math.min(width - radius, screenX));
}

// A nearby reply can sit above my own bubble. Allow for hats and motion
// between layout passes, and keep the player's face and name clear.
function bubbleLift(view: BubbleView, actor: Point2D, text: string, placed: (Point2D & { radius: number })[]) {
  const { player, x, y, width, height } = view;
  if (actor.x < x || actor.x > x + width || actor.y > y + height) return;
  const center = x + bubbleCenter(actor.x - x, width, text);
  const radius = bubbleRadius(text);
  const dx = Math.abs(center - player.x);
  let row = actor.y;
  while (row >= y + 115 && actor.y - row <= 110) {
    if (dx < radius + 105 && row > player.y - 46 && row < player.y + 150) {
      row = player.y - 48;
      continue;
    }
    const other = placed.find(p => Math.abs(p.x - center) < p.radius + radius && Math.abs(p.y - row) < 46);
    if (other) {
      row = other.y - 48;
      continue;
    }
    placed.push({ x: center, y: row, radius });
    return actor.y - row;
  }
}

// Only spend a slot when a speaker can be seen. Traverse newest first so
// roster order cannot hide a more recent reply. My own chat and private
// interactions are independent of the public bubble limit.
export function mapBubbles(
  messages: readonly ClassMessage[], myId: string | undefined, now: number, limit: number,
  view?: BubbleView,
) {
  const labels = new Map<string, string>();
  const lifts = new Map<string, number>();
  const seen = new Set<string>();
  const placed: (Point2D & { radius: number })[] = [];
  let pokedAt = 0;
  let speakers = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    const age = now - m.at;
    if (age > 4000) break;
    if (m.kind === "poke" && m.target && age < 2200) {
      if (!labels.has(m.from)) labels.set(m.from, "콕!");
      if (!labels.has(m.target)) labels.set(m.target, m.nickname + "님이 콕!");
      if (!pokedAt && m.target === myId) pokedAt = m.at;
    } else if (m.kind === "chat" && !labels.has(m.from)) {
      if (m.from !== myId) {
        if (speakers >= limit) continue;
        if (view) {
          // If a newer reply cannot fit, never display an older reply in its place.
          if (seen.has(m.from)) continue;
          seen.add(m.from);
          const pos = view.positions.get(m.from);
          if (!pos) continue;
          const lift = bubbleLift(view, pos, m.text, placed);
          if (lift === undefined) continue;
          if (lift) lifts.set(m.from, lift);
        }
        speakers++;
      }
      const chars = Array.from(m.text);
      labels.set(m.from, chars.slice(0, 15).join("") + (chars.length > 15 ? "…" : ""));
    }
  }
  return { labels, lifts, pokedAt };
}

// Rank bonuses for existing 3D rigs must not change the density threshold.
// Otherwise dropping the rigs also drops the bonus and rebuilds them next tick.
export function isDenseCrowd(players: readonly Point2D[], me: Point2D, wasDense: boolean) {
  if (players.length < 13) return false;
  const radius = wasDense ? 245 : 200;
  let nearby = 0;
  for (const player of players) {
    const dx = player.x - me.x, dy = player.y - me.y;
    if (dx * dx + dy * dy < radius * radius && ++nearby === 13) return true;
  }
  return false;
}

// A canvas created while WebGL is unavailable can still be upgraded later.
// Keep successful portraits across restores. Retry unfinished ones only once
// per overlay, when the corresponding classmate is actually visible again.
export class CrowdPortraits<T> {
  private readonly entries = new WeakMap<EquippedCosmetics, { image: T; attempt: number | null }>();
  private generation = 0;

  constructor(
    private readonly fallback: (color: string, outfit: EquippedCosmetics) => T,
    private readonly load: (color: string, outfit: EquippedCosmetics, ready: (image: T) => void) => void,
  ) {}

  restored() {
    this.generation++;
  }

  get(color: string, outfit: EquippedCosmetics, use3D: boolean) {
    let entry = this.entries.get(outfit);
    if (!entry) {
      entry = { image: this.fallback(color, outfit), attempt: -1 };
      this.entries.set(outfit, entry);
    }
    const generation = this.generation;
    if (use3D && entry.attempt !== null && entry.attempt !== generation) {
      entry.attempt = generation;
      this.load(color, outfit, (image) => {
        if (entry.attempt !== generation) return;
        entry.image = image;
        entry.attempt = null;
      });
    }
    return entry.image;
  }
}

const districtCell = (p: Point2D) => Math.round(p.x / 22) + ":" + Math.round(p.y / 18);
const campusCell = (p: Point2D) => Math.round(p.x / 36) + ":" + Math.round(p.y / 32);
const neighbors = [[0, -18], [-22, 0], [22, 0], [0, 18]] as const;

// Only occupancy changes between layouts. Keep the column-first order so
// equidistant slots still resolve to the same side of the player.
function campusPadSlots(pad: typeof OX_PAD_O) {
  const slots = [];
  for (let col = 0; col < 11; col++) {
    for (let row = 0; row < 10; row++) {
      const y = pad.y + (row + .5) * pad.height / 10;
      const x = pad.x + 20 + col * 40;
      const point = { x, y };
      slots.push({ point, key: campusCell(point) });
    }
  }
  return slots;
}

const campusSlots = { O: campusPadSlots(OX_PAD_O), X: campusPadSlots(OX_PAD_X) };

// Align each row with the perspective of the painted tile. Even after leaving
// space for the local avatar, marker and name there are 100+ usable seats.
function districtPadSlots(side: "O" | "X") {
  const slots = [];
  const pad = plazaPads[side];
  for (let y = pad.y + 16; y < pad.y + pad.height; y += 18.5) {
    const span = padSpan(side, y);
    if (!span) continue;
    for (let x = Math.ceil((span.left + 7) / 22) * 22; x <= span.right - 7; x += 22) {
      const point = { x, y };
      slots.push({ point, key: districtCell(point) });
    }
  }
  return slots;
}
const plazaSlots = { O: districtPadSlots("O"), X: districtPadSlots("X") };
const plazaSeats = new Map([...plazaSlots.O, ...plazaSlots.X].map(s => [s.key, s.point]));

// Fill both sides from the centre out so even a narrow phone sees both groups.
// Keep the sign and the south speed pad clear. The last row narrows at the trees.
function districtWaitingSlots() {
  const positions = [];
  for (let dx = 22; dx <= 330; dx += 22) {
    for (const y of [580, 799, 555, 827, 530, 855, 883]) {
      if ((y <= 580 && dx < 66) || (y >= 799 && y <= 855 && dx < 44)) continue;
      for (const x of [plazaSign.x - dx, plazaSign.x + dx]) {
        const point = { x, y };
        if (clearCampusPath(point, point, PLAYER_RADIUS, districtWalls)) {
          positions.push({ point, key: districtCell(point) });
        }
      }
    }
  }
  return positions;
}
const plazaWaiting = districtWaitingSlots();
const inPlazaLane = (p: Point2D) =>
  Math.abs(p.x - plazaCenter.x) < 30 && Math.abs(p.y - plazaCenter.y) < 96;
export const coversPlayer = (p: Point2D, me: Point2D) =>
  Math.abs(p.x - me.x) < 33 && p.y > me.y - 97 && p.y < me.y + 49;

// A whole class on the opposite tile is dense even far from the viewer.
export function crowdedPlaza(players: readonly Point2D[]) {
  if (players.length < 13) return false;
  let count = 0;
  for (const p of players) {
    if ((inPlazaLane(p) || financialDistrictPad(p)) && ++count >= 13) return true;
  }
  return false;
}

const laneLeft = OX_PAD_O.x + OX_PAD_O.width;
const laneRight = OX_PAD_X.x;
const padBottom = OX_PAD_O.y + OX_PAD_O.height;

// Keep the class on the same floor. Two columns fit in the centre lane and
// along each sideline. The last two rows stop before the railing and stairs.
function campusWaitingSlots() {
  const cx = (laneLeft + laneRight) / 2;
  const cy = OX_ARENA.y + OX_ARENA.height / 2;
  const positions: Point2D[] = [];
  const left = OX_PAD_O.x;
  const right = OX_PAD_X.x + OX_PAD_X.width;
  const columns = [cx - 18, cx + 18, left - 12, right + 12, left - 37, right + 37];
  for (let y = OX_PAD_O.y + 16; y < padBottom; y += 32) {
    for (const x of columns) positions.push({ x, y });
  }
  for (let x = left - 20; x <= right + 20; x += 40) {
    positions.push({ x, y: padBottom + 14 }, { x, y: padBottom + 46 });
  }
  const distance = (p: Point2D) => (p.x - cx) ** 2 + (p.y - cy) ** 2;
  return positions.sort((a, b) => distance(a) - distance(b))
    .map(point => ({ point, key: campusCell(point) }));
}
const waitingSlots = campusWaitingSlots();

// Follow the pavement around corners instead of stacking everyone when the
// straight line from the station or the riverside is blocked by a planter.
function* nearbyPavement(origin: Point2D) {
  const queue = [origin];
  const seen = new Set([districtCell(origin)]);
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i]!;
    for (const [dx, dy] of neighbors) {
      const p = { x: from.x + dx, y: from.y + dy };
      if (p.x < PLAYER_RADIUS || p.x > WORLD_WIDTH - PLAYER_RADIUS ||
          p.y < PLAYER_RADIUS || p.y > WORLD_HEIGHT - PLAYER_RADIUS) continue;
      const key = districtCell(p);
      if (seen.has(key) || financialDistrictPad(p) ||
          !clearCampusPath(from, p, PLAYER_RADIUS, districtWalls)) continue;
      seen.add(key);
      queue.push(p);
      yield p;
    }
  }
}

// Display only. Never snap the local player, alter quiz positions, or move a
// remote avatar across an answer boundary to make room for another player.
export function spreadCrowd(
  players: readonly ClassmatePresenceDto[],
  me: Point2D,
  city = false,
  compact = city && crowdedPlaza(players),
) {
  const padAt = city ? financialDistrictPad : detectOxPad;
  const slots = city ? plazaSlots : campusSlots;
  const occupied = new Set<string>();
  const cell = city ? districtCell : campusCell;
  // Reserve real positions first. Share one lazy search per crowded cell for
  // each layout, so 100 arrivals at the same station cost a single traversal.
  const reserved = city ? new Set(players.map(cell)) : undefined;
  const searches = new Map<string, ReturnType<typeof nearbyPavement>>();
  let waiting = 0;
  let reservedCampus: Set<string> | undefined;
  occupied.add(cell(me));
  return players.map(player => {
    const key = cell(player);
    const answer = padAt(player);
    if (compact && !answer && inPlazaLane(player)) {
      while (waiting < plazaWaiting.length) {
        const slot = plazaWaiting[waiting++]!;
        if (reserved?.has(slot.key) || occupied.has(slot.key) || coversPlayer(slot.point, me)) continue;
        occupied.add(slot.key);
        return { ...player, ...slot.point };
      }
    }
    if (!occupied.has(key)) {
      if (!compact || !answer) {
        occupied.add(key);
        return player;
      }
      const seat = plazaSeats.get(key);
      if (seat && !coversPlayer(seat, me)) {
        occupied.add(key);
        return player.x === seat.x && player.y === seat.y ? player : { ...player, ...seat };
      }
    }
    let best = Infinity;
    let point: Point2D | undefined;
    if (answer) {
      for (const { point: p, key: slot } of slots[answer]) {
        const d = (p.x - player.x) ** 2 + (p.y - player.y) ** 2;
        if (d < best && !occupied.has(slot) && !reserved?.has(slot) && !(compact && coversPlayer(p, me))) {
          best = d;
          point = p;
        }
      }
    } else if (city) {
      const search = searches.get(key) ?? nearbyPavement(player);
      searches.set(key, search);
      let candidate = search.next();
      while (!candidate.done) {
        const slot = cell(candidate.value);
        if (!occupied.has(slot) && !reserved?.has(slot)) {
          point = candidate.value;
          break;
        }
        candidate = search.next();
      }
    } else if (players.length >= 13 && player.x > laneLeft && player.x < laneRight &&
               player.y >= OX_PAD_O.y && player.y <= padBottom) {
      // One pass for the whole class. Leave room for the local 3D avatar.
      reservedCampus ??= new Set(players.map(campusCell));
      while (waiting < waitingSlots.length) {
        const slot = waitingSlots[waiting++]!;
        const p = slot.point;
        if (occupied.has(slot.key) || reservedCampus.has(slot.key)) continue;
        if (Math.abs(p.x - me.x) < 36 && Math.abs(p.y - me.y) < 50) continue;
        point = p;
        break;
      }
    } else {
      const floor = getCampusFloor(player.y);
      for (let i = 1; i <= 150; i++) {
        const r = 36 * Math.sqrt(i * 0.7);
        const p = { x: player.x + Math.cos(i * 2.4) * r, y: player.y + Math.sin(i * 2.4) * r };
        if (p.x < 16 || p.x > 1904 || p.y < 72 || p.y > 1264 ||
            getCampusFloor(p.y) !== floor || occupied.has(cell(p)) || padAt(p) || !clearCampusPath(player, p)) continue;
        point = p;
        break;
      }
    }
    if (!point) return player;
    occupied.add(cell(point));
    return { ...player, ...point };
  });
}
