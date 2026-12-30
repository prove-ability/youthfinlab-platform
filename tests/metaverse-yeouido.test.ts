import { describe, expect, it } from "vitest";
import { clearCampusPath, PLAYER_RADIUS, type Point2D, type Rect2D } from "@repo/utils/metaverse";
import { planCampusWalk, stepCampusWalk } from "../apps/metaverse/lib/campus-walk";
import {
  station,
  financialDistrictPad,
  districtZones,
  districtActive,
  districtWalls,
  plazaCenter,
  plazaPads,
  plazaSign,
} from "../apps/metaverse/lib/yeouido";

const center = (r: Rect2D) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const river = { x: 960, y: 398 };
const routes = [
  station,
  river,
  ...districtZones.map((z) => center(z.triggerRect)),
  ...Object.values(plazaPads).map(center),
];
function walk(from: Point2D, goal: Point2D, stride: number, plazaSignVisible = false) {
  const route = planCampusWalk(from, goal, true, plazaSignVisible);
  for (let n = 0; n < 1600; n++) {
    const step = stepCampusWalk(from, route, stride, true);
    if (step.blocked || !clearCampusPath(from, step.position, PLAYER_RADIUS, districtWalls))
      throw new Error(`Blocked from ${from.x},${from.y} to ${goal.x},${goal.y}`);
    from = step.position;
    if (step.arrived) return from;
  }
  throw new Error("Route did not finish");
}
describe("여의도 금융지구", () => {
  it.each([3, 12, 28])("walks every pair of destinations at stride %i", (stride) => {
    for (const from of routes) for (const goal of routes) expect(walk(from, goal, stride)).toEqual(goal);
  });
  it("stops in front of each company when a player points at the roof", () => {
    for (const z of districtZones) expect(districtActive(walk(station, center(z.rect), 8))).toBe(z.id);
  });
  it("routes the shortcut and visible sign to the same neutral lane as the guide", () => {
    const guide = center(districtZones.find((z) => z.id === "ox_plaza")!.triggerRect);
    expect(plazaCenter).toEqual(guide);
    expect(districtActive(plazaSign)).toBeNull();
    for (const from of routes) {
      expect(walk(from, plazaCenter, 12)).toEqual(guide);
      for (const point of [plazaSign, { x: plazaSign.x + 40, y: plazaSign.y - 15 }]) {
        const arrival = walk(from, point, 12, true);
        expect(arrival).toEqual(guide);
        expect(districtActive(arrival)).toBe("ox_plaza");
        expect(financialDistrictPad(arrival)).toBeNull();
      }
    }
  });
  it("preserves minimap, hidden sign, nearby floor and individual O/X pad taps", () => {
    expect(walk(station, plazaSign, 8)).toEqual(plazaSign);
    const floor = { x: plazaSign.x + 65, y: plazaSign.y };
    expect(walk(station, floor, 8, true)).toEqual(floor);
    for (const side of ["O", "X"] as const) {
      const target = center(plazaPads[side]);
      const arrival = walk(plazaCenter, target, 8, true);
      expect(arrival).toEqual(target);
      expect(financialDistrictPad(arrival)).toBe(side);
    }
  });
  it("follows the perspective of the pads and leaves a neutral lane", () => {
    for (const side of ["O", "X"] as const)
      expect(financialDistrictPad(center(plazaPads[side]))).toBe(side);
    for (const p of [{ x: 640, y: 600 }, { x: 1280, y: 600 }, { x: 960, y: 685 }, station, river])
      expect(financialDistrictPad(p)).toBeNull();
    expect(financialDistrictPad({ x: 640, y: 746 })).toBe("O");
    expect(financialDistrictPad({ x: 1280, y: 746 })).toBe("X");
  });
});
