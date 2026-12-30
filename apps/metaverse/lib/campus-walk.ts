import {
  PLAYER_RADIUS,
  SOLID_OBSTACLES,
  circleIntersectsRect,
  clampToCampus,
  clearCampusPath,
  resolvePlayerMovement,
  type Point2D,
} from "@repo/utils/metaverse";
import { districtAt, districtWalls, isPlazaSign, plazaCenter } from "./yeouido";
import { campusZoneAt } from "./campus";

// 난간 끝이 계단 입구다. 연못·건물에 가려진 모서리는 경유지에서 제외한다.
const clearance = PLAYER_RADIUS + 10;
const buildCorners = (walls: typeof SOLID_OBSTACLES) => walls.flatMap(({ x, y, width, height }) =>
  [x - clearance, x + width + clearance].flatMap((cx) =>
    [y - clearance, y + height + clearance].map((cy) => ({ x: cx, y: cy })),
  ),
).map((point) => clampToCampus(point)).filter((point) => clearCampusPath(point, point, PLAYER_RADIUS, walls));
const campusCorners = buildCorners(SOLID_OBSTACLES);
const districtCorners = buildCorners(districtWalls);

const distance = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);

// 물속이나 난간을 누르면 가장 가까운 보행 지점까지 안내한다.
function walkableTarget(start: Point2D, goal: Point2D, walls: typeof SOLID_OBSTACLES, corners: Point2D[]) {
  const point = clampToCampus(goal);
  const solid = walls.find((r) => circleIntersectsRect(point, PLAYER_RADIUS, r));
  if (!solid) return point;
  const candidates = [
    { x: solid.x - PLAYER_RADIUS, y: point.y },
    { x: solid.x + solid.width + PLAYER_RADIUS, y: point.y },
    { x: point.x, y: solid.y - PLAYER_RADIUS },
    { x: point.x, y: solid.y + solid.height + PLAYER_RADIUS },
  ].map((p) => clampToCampus(p)).filter((p) => clearCampusPath(p, p, PLAYER_RADIUS, walls));
  const cost = (p: Point2D) => distance(point, p) + 0.2 * distance(start, p);
  if (!candidates.length) candidates.push(...corners);
  return candidates.sort((a, b) => cost(a) - cost(b))[0] ?? start;
}

// 직선 이동이 막힌 경우에만 모서리를 경유해 목적지까지 최단 우회로를 찾는다.
export function planCampusWalk(start: Point2D, goal: Point2D, city = false, plazaSignVisible = false) {
  const walls = city ? districtWalls : SOLID_OBSTACLES;
  const corners = city ? districtCorners : campusCorners;
  // 미니맵의 건물 지붕을 눌러도 실제로 걸어갈 수 있는 문 앞에서 멈춘다.
  const zone = (city ? districtAt : campusZoneAt)(goal.x, goal.y);
  const door = zone && zone.id !== "ox_plaza" ? zone.triggerRect : null;
  const target = city && plazaSignVisible && isPlazaSign(goal) ? plazaCenter : goal;
  const point = door
    ? { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    : walkableTarget(start, target, walls, corners);
  const turns: Point2D[] = [];
  if (clearCampusPath(start, point, PLAYER_RADIUS, walls)) return { point, turns };
  const pending = new Set([...corners, point]);
  const costs = new Map<Point2D, number>();
  const previous = new Map<Point2D, Point2D>();
  let current = start;
  let traveled = 0;
  while (current !== point) {
    let next: Point2D | undefined;
    let best = Infinity;
    for (const candidate of pending) {
      const cost = traveled + distance(current, candidate);
      let known = costs.get(candidate) ?? Infinity;
      if (cost < known && clearCampusPath(current, candidate, PLAYER_RADIUS, walls)) {
        known = cost;
        costs.set(candidate, cost);
        previous.set(candidate, current);
      }
      const estimate = known + distance(candidate, point);
      if (estimate < best) {
        best = estimate;
        next = candidate;
      }
    }
    if (!next) return { point, turns };
    pending.delete(next);
    current = next;
    traveled = costs.get(next)!;
  }
  for (let p = previous.get(point); p && p !== start; p = previous.get(p)) {
    turns.unshift(p);
  }
  return { point, turns };
}

export type CampusWalk = ReturnType<typeof planCampusWalk>;

export function stepCampusWalk(
  from: Point2D,
  walk: CampusWalk,
  stride: number,
  city = false,
) {
  const turn = walk.turns[0];
  const target = turn ?? walk.point;
  const dist = distance(from, target);
  // 발판 가장자리도 눌렀을 때 선택한 칸까지 정확히 이동한다.
  if (!turn && dist < 0.001)
    return { position: from, arrived: true, blocked: false };
  const ratio = dist ? Math.min(1, stride / dist) : 0;
  const position = resolvePlayerMovement(from, {
    x: (target.x - from.x) * ratio,
    y: (target.y - from.y) * ratio,
  }, PLAYER_RADIUS, city ? districtWalls : SOLID_OBSTACLES);
  const reachedTurn = turn && distance(position, turn) < 1;
  if (reachedTurn) walk.turns.shift();
  const blocked =
    !reachedTurn && stride > 0 && distance(from, position) < 0.001;
  return { position, arrived: false, blocked };
}
