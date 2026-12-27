import { describe, expect, it } from "vitest";
import {
  BASE_PLAYER_SPEED,
  BICYCLE_SPEED_MULTIPLIER,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  SOLID_OBSTACLES,
  SPEED_PAD_MULTIPLIER,
  TOWN_DISCOVERY_SPOTS,
  TOWN_ZONES,
  circleIntersectsRect,
  detectActiveZone,
  detectStaircase,
  getCampusFloor,
  type Point2D,
} from "@repo/utils/metaverse";
import {
  planCampusWalk,
  stepCampusWalk,
} from "../apps/metaverse/lib/campus-walk";

function walkTo(start: Point2D, target: Point2D, stride: number) {
  const walk = planCampusWalk(start, target);
  let position = start;
  for (let frame = 0; frame < 1000; frame++) {
    const step = stepCampusWalk(position, walk, stride);
    if (step.arrived) {
      expect(
        Math.hypot(walk.point.x - position.x, walk.point.y - position.y),
      ).toBeLessThanOrEqual(10);
      return position;
    }
    if (step.blocked) throw new Error(`Blocked at ${JSON.stringify(position)}`);
    if (getCampusFloor(position.y) !== getCampusFloor(step.position.y)) {
      expect(detectStaircase(step.position)).not.toBeNull();
    }
    position = step.position;
    if (
      SOLID_OBSTACLES.some((rect) =>
        circleIntersectsRect(position, PLAYER_RADIUS, rect),
      )
    ) {
      throw new Error(`Inside obstacle at ${JSON.stringify(position)}`);
    }
  }
  throw new Error("Walk did not finish");
}

describe("Campus click-to-walk", () => {
  it("keeps a straight route on open ground and through the central stairs", () => {
    expect(planCampusWalk(PLAYER_SPAWN, { x: 960, y: 210 }).turns).toEqual([]);
    expect(planCampusWalk(PLAYER_SPAWN, { x: 1200, y: 820 }).turns).toEqual([]);
  });

  it.each([
    BASE_PLAYER_SPEED / 60,
    BASE_PLAYER_SPEED * BICYCLE_SPEED_MULTIPLIER * SPEED_PAD_MULTIPLIER * 0.05,
  ])("reaches both upper corridors and returns at %f px/frame", (stride) => {
    for (const spot of TOWN_DISCOVERY_SPOTS.filter(
      (s) => getCampusFloor(s.y) === "2F",
    )) {
      const end = walkTo(PLAYER_SPAWN, spot, stride);
      walkTo(end, PLAYER_SPAWN, stride);
      for (const zone of TOWN_ZONES) {
        const { x, y, width, height } = zone.triggerRect;
        const door = { x: x + width / 2, y: y + height / 2 };
        const entrance = walkTo(end, door, stride);
        expect(detectActiveZone(entrance)).toBe(zone.id);
        walkTo(entrance, spot, stride);
      }
    }
  });

  it("routes a second tap away from the railing where the old walk stopped", () => {
    walkTo({ x: 530, y: 498 }, { x: 530, y: 235 }, 4);
    walkTo({ x: 1385, y: 438 }, { x: 1385, y: 720 }, 4);
  });

  it("stops outside the door when the minimap target is inside a building", () => {
    for (const zone of TOWN_ZONES) {
      if (zone.id === "ox_plaza") continue;
      const { x, y, width, height } = zone.rect;
      const roof = { x: x + width / 2, y: y + height / 2 };
      expect(detectActiveZone(walkTo(PLAYER_SPAWN, roof, 4))).toBe(zone.id);
    }
  });

  it("can reroute between all discovery spots, including both sides of the pond", () => {
    for (const from of TOWN_DISCOVERY_SPOTS) {
      for (const to of TOWN_DISCOVERY_SPOTS) {
        const end = walkTo(from, to, 12);
        expect(Math.hypot(to.x - end.x, to.y - end.y)).toBeLessThanOrEqual(10);
      }
    }
  });
});
