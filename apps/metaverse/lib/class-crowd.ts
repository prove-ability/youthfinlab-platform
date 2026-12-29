import { districtWalls, financialDistrictPad, padSpan, plazaPads } from "./yeouido";
import {
  clearCampusPath, detectOxPad, OX_PAD_O, OX_PAD_X, PLAYER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH,
  type ClassmatePresenceDto, type Point2D,
} from "@repo/utils/metaverse";

const districtCell = (p: Point2D) => Math.round(p.x / 22) + ":" + Math.round(p.y / 18);
const campusCell = (p: Point2D) => Math.round(p.x / 36) + ":" + Math.round(p.y / 32);
const neighbors = [[0, -18], [-22, 0], [22, 0], [0, 18]] as const;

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
export function spreadCrowd(players: readonly ClassmatePresenceDto[], me: Point2D, city = false) {
  const padAt = city ? financialDistrictPad : detectOxPad;
  const pads = city ? plazaPads : { O: OX_PAD_O, X: OX_PAD_X };
  const occupied = new Set<string>();
  const cell = city ? districtCell : campusCell;
  // Reserve real positions first. Share one lazy search per crowded cell for
  // each layout, so 100 arrivals at the same station cost a single traversal.
  const reserved = city ? new Set(players.map(cell)) : undefined;
  const searches = new Map<string, ReturnType<typeof nearbyPavement>>();
  occupied.add(cell(me));
  return players.map(player => {
    const key = cell(player);
    if (!occupied.has(key)) {
      occupied.add(key);
      return player;
    }
    const answer = padAt(player);
    let best = Infinity;
    let point: Point2D | undefined;
    if (answer) {
      const pad = pads[answer];
      for (let col = 0; col < 11; col++) {
        for (let row = 0; row < 10; row++) {
          const y = pad.y + (row + .5) * pad.height / 10;
          const span = city ? padSpan(answer,y) : null;
          const p = { x: span ? span.left + (col+.5) * (span.right-span.left)/11 : pad.x+20+col*40, y };
          const d = (p.x - player.x) ** 2 + (p.y - player.y) ** 2;
          if (d < best && !occupied.has(cell(p)) && !reserved?.has(cell(p))) {
            best = d;
            point = p;
          }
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
    } else {
      for (let i = 1; i <= 150; i++) {
        const r = 36 * Math.sqrt(i * 0.7);
        const p = { x: player.x + Math.cos(i * 2.4) * r, y: player.y + Math.sin(i * 2.4) * r };
        if (p.x < 16 || p.x > 1904 || p.y < 72 || p.y > 1264 ||
            occupied.has(cell(p)) || padAt(p) || !clearCampusPath(player, p)) continue;
        point = p;
        break;
      }
    }
    if (!point) return player;
    occupied.add(cell(point));
    return { ...player, ...point };
  });
}
