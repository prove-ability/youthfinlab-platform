import { describe, expect, it } from "vitest";
import {
  BASE_PLAYER_SPEED,
  BICYCLE_SPEED_MULTIPLIER,
  CAMPUS_STAIRCASES,
  OX_PAD_O,
  OX_PAD_X,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  SOLID_OBSTACLES,
  SPEED_PAD_MULTIPLIER,
  TOWN_DISCOVERY_SPOTS,
  TOWN_ZONES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  circleIntersectsRect,
  detectActiveZone,
  detectOxPad,
  detectStaircase,
  getCampusFloor,
  resolvePlayerMovement,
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

  it("connects all three stairs to the lower floor, including the west pond deck", () => {
    for (const { rect } of CAMPUS_STAIRCASES) {
      const x = rect.x + rect.width / 2;
      const upper = { x, y: 395 };
      const lower = { x, y: x < 400 ? 620 : 575 };
      expect(planCampusWalk(upper, lower).turns).toEqual([]);
      expect(walkTo(upper, lower, 24)).toEqual(lower);
      expect(walkTo(lower, upper, 24)).toEqual(upper);
    }
  });

  it.each([["O", OX_PAD_O], ["X", OX_PAD_X]] as const)(
    "fits 100 distinct player footprints on %s with a clear route from the center",
    (letter, pad) => {
      const spacingX = pad.width / 10;
      const spacingY = pad.height / 10;
      expect(Math.min(spacingX, spacingY)).toBeGreaterThanOrEqual(PLAYER_RADIUS * 2);
      const middle = { x: WORLD_WIDTH / 2, y: pad.y + pad.height / 2 };
      expect(detectOxPad(middle)).toBeNull();
      for (let i = 0; i < 100; i++) {
        const destination = {
          x: pad.x + ((i % 10) + 0.5) * spacingX,
          y: pad.y + (Math.floor(i / 10) + 0.5) * spacingY,
        };
        const end = walkTo(middle, destination, 23);
        expect(detectOxPad(end)).toBe(letter);
        expect(detectActiveZone(end)).toBe("ox_plaza");
      }
    },
  );

  it("walks the final pixels over the neutral line instead of counting the old pad", () => {
    const y = OX_PAD_O.y + 85;
    const x = OX_PAD_O.x + OX_PAD_O.width;
    expect(detectOxPad(walkTo({ x: x + 4, y }, { x, y }, 4))).toBe("O");
    expect(detectOxPad(walkTo({ x, y }, { x: x + 1, y }, 4))).toBeNull();
  });

  it("does not tunnel through walls and can walk away from a rounded corner", () => {
    const below = { x: 530, y: 534 };
    expect(resolvePlayerMovement(below, { x: 0, y: -180 })).toEqual(below);
    const start = { x: 147, y: 110 };
    expect(resolvePlayerMovement(start, { x: -15, y: -15 })).toEqual({ x: 132, y: 95 });
    expect(detectActiveZone(walkTo(start, { x: 295, y: 309 }, 18))).toBe("quiz_center");
  });

  it("takes edge, water, bleacher and railing taps to walkable ground", () => {
    for (const target of [
      { x: 0, y: 0 }, { x: WORLD_WIDTH, y: WORLD_HEIGHT },
      { x: 1625, y: 625 }, { x: 640, y: 1160 }, { x: 315, y: 700 },
      { x: 735, y: 528 }, { x: 590, y: 460 },
    ]) {
      const end = walkTo(PLAYER_SPAWN, target, 18);
      expect(Math.hypot(end.x - target.x, end.y - target.y)).toBeLessThan(95);
    }
  });
});
