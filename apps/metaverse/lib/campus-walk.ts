import {
  PLAYER_RADIUS,
  SOLID_OBSTACLES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  circleIntersectsRect,
  resolvePlayerMovement,
  type Point2D,
} from "@repo/utils/metaverse";
import { campusZoneAt } from "./campus";

// 난간 끝이 계단 입구다. 연못·건물에 가려진 모서리는 경유지에서 제외한다.
const clearance = PLAYER_RADIUS + 10;
const corners = SOLID_OBSTACLES.flatMap(({ x, y, width, height }) =>
  [x - clearance, x + width + clearance].flatMap((cx) =>
    [y - clearance, y + height + clearance].map((cy) => ({ x: cx, y: cy })),
  ),
).filter(
  (p) =>
    p.x >= PLAYER_RADIUS &&
    p.x <= WORLD_WIDTH - PLAYER_RADIUS &&
    p.y >= PLAYER_RADIUS &&
    p.y <= WORLD_HEIGHT - PLAYER_RADIUS &&
    !SOLID_OBSTACLES.some((rect) =>
      circleIntersectsRect(p, PLAYER_RADIUS, rect),
    ),
);

// 선분이 캐릭터 반경만큼 확장한 장애물 안에 놓이는 구간이 있는지 확인한다.
function clearPath(from: Point2D, to: Point2D) {
  return !SOLID_OBSTACLES.some((rect) => {
    let enter = 0;
    let exit = 1;
    for (const axis of ["x", "y"] as const) {
      const min = rect[axis] - PLAYER_RADIUS;
      const max =
        rect[axis] + (axis === "x" ? rect.width : rect.height) + PLAYER_RADIUS;
      const delta = to[axis] - from[axis];
      if (!delta) {
        if (from[axis] <= min || from[axis] >= max) return false;
        continue;
      }
      const a = (min - from[axis]) / delta;
      const b = (max - from[axis]) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter >= exit) return false;
    }
    return true;
  });
}

const distance = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y);

// 클릭 시에만 계산한다. 직선 이동이 막힌 경우 작은 고정 모서리 집합에서
// 최단 우회로를 찾고, 도착할 수 없는 물속 등은 기존 충돌 처리에 맡긴다.
export function planCampusWalk(start: Point2D, goal: Point2D) {
  // 미니맵의 건물 지붕을 눌러도 실제로 걸어갈 수 있는 문 앞에서 멈춘다.
  const zone = campusZoneAt(goal.x, goal.y);
  const door = zone && zone.id !== "ox_plaza" ? zone.triggerRect : null;
  const point = door
    ? { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    : goal;
  const turns: Point2D[] = [];
  if (clearPath(start, point)) return { point, turns };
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
      if (cost < known && clearPath(current, candidate)) {
        known = cost;
        costs.set(candidate, cost);
        previous.set(candidate, current);
      }
      if (known < best) {
        best = known;
        next = candidate;
      }
    }
    if (!next) return { point, turns };
    pending.delete(next);
    current = next;
    traveled = best;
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
) {
  const turn = walk.turns[0];
  const target = turn ?? walk.point;
  const dist = distance(from, target);
  if (!turn && dist <= 10)
    return { position: from, arrived: true, blocked: false };
  const ratio = dist ? Math.min(1, stride / dist) : 0;
  const position = resolvePlayerMovement(from, {
    x: (target.x - from.x) * ratio,
    y: (target.y - from.y) * ratio,
  });
  const reachedTurn = turn && distance(position, turn) < 1;
  if (reachedTurn) walk.turns.shift();
  const blocked =
    !reachedTurn && stride > 0 && distance(from, position) < 0.001;
  return { position, arrived: false, blocked };
}
