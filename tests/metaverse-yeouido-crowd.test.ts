import { describe, expect, it } from "vitest";
import { clearCampusPath, PLAYER_RADIUS, type Point2D, type Rect2D } from "@repo/utils/metaverse";
import { crowdedPlaza, spreadCrowd } from "../apps/metaverse/lib/class-crowd";
import {
  districtWalls,
  districtZones,
  financialDistrictPad,
  isPlazaSign,
  plazaCenter,
  plazaPads,
  station,
} from "../apps/metaverse/lib/yeouido";

const center = (r: Rect2D) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const peer = (point: Point2D, id: number) => ({
  ...point,
  profileId: String(id),
  nickname: "참가자" + id,
  avatarColor: "#ffc49d",
  equipped: {},
  emote: null,
  emoteAt: null,
});

describe("Yeouido crowd placement", () => {
  it("keeps 99 classmates clear of the plaza sign, the caller and both answers", () => {
    const roster = Array.from({ length: 99 }, (_, i) => peer(plazaCenter, i));
    const display = spreadCrowd(roster, plazaCenter, true);
    expect(crowdedPlaza(roster)).toBe(true);
    expect(crowdedPlaza(roster.slice(0, 12))).toBe(false);
    expect(crowdedPlaza(roster.map(() => station))).toBe(false);
    for (const [i, p] of display.entries()) {
      expect(financialDistrictPad(p)).toBeNull();
      expect(isPlazaSign(p)).toBe(false);
      expect(Math.abs(p.y - plazaCenter.y)).toBeGreaterThanOrEqual(97);
      expect(display.slice(0, i).some(q =>
        Math.abs(q.x - p.x) < 22 && Math.abs(q.y - p.y) < 25,
      )).toBe(false);
    }
  });

  it.each(["O", "X"] as const)("keeps a full %s pad readable from either side and the lane", (side) => {
    const other = side === "O" ? "X" : "O";
    const target = center(plazaPads[side]);
    const roster = Array.from({ length: 99 }, (_, i) => peer(target, i));
    expect(crowdedPlaza(roster)).toBe(true);
    for (const me of [target, center(plazaPads[other]), plazaCenter, { x: target.x + 28, y: 680 }]) {
      const display = spreadCrowd(roster, me, true);
      for (const [i, p] of display.entries()) {
        expect(financialDistrictPad(p)).toBe(side);
        expect(Math.abs(p.x - me.x) < 33 && p.y > me.y - 97 && p.y < me.y + 49).toBe(false);
        expect(display.slice(0, i).some(q =>
          Math.abs(q.x - p.x) < 22 && Math.abs(q.y - p.y) < 18.5,
        )).toBe(false);
      }
    }
  });

  const stops = [
    { label: "station", point: station },
    { label: "riverside", point: { x: 960, y: 398 } },
    { label: "O", point: center(plazaPads.O) },
    { label: "X", point: center(plazaPads.X) },
    ...districtZones.map((zone) => ({ label: zone.label, point: center(zone.triggerRect) })),
  ];
  for (const { label, point } of stops) {
    it(`gives 100 arrivals separate walkable positions at ${label} without changing answers`, () => {
      const roster = Array.from({ length: 99 }, (_, i) => peer(point, i));
      const display = spreadCrowd(roster, point, true);
      const cells = [point, ...display].map((p) => Math.round(p.x / 22) + ":" + Math.round(p.y / 18));
      expect(new Set(cells).size).toBe(100);
      expect(display.every((p) => clearCampusPath(p, p, PLAYER_RADIUS, districtWalls))).toBe(true);
      expect(display.every((p) => financialDistrictPad(p) === financialDistrictPad(point))).toBe(true);
      expect(roster.every((p) => p.x === point.x && p.y === point.y)).toBe(true);
      expect(spreadCrowd(roster, point, true)).toEqual(display);
    });
  }

  it.each(["O", "X"] as const)("reuses %s slots while respecting a classmate's new position", (answer) => {
    const me = center(plazaPads[answer]);
    const roster = Array.from({ length: 99 }, (_, i) => peer(me, i));
    const coordinates = ({ x, y }: Point2D) => ({ x, y });
    const original = spreadCrowd(roster, me, true).map(coordinates);

    // The last arrival walks into the first slot. Reserve it before assigning
    // the other 98 classmates, then free it again when the player returns.
    const moved = peer(original[0]!, 98);
    const display = spreadCrowd([...roster.slice(0, -1), moved], me, true);
    expect(display.at(-1)).toBe(moved);
    expect(display.slice(0, -1).map(coordinates)).toEqual(original.slice(1));
    expect(spreadCrowd(roster, me, true).map(coordinates)).toEqual(original);
  });

  it("keeps solo classmates in their original positions even when a crowd appears first", () => {
    const solo = peer({ x: station.x, y: station.y - 18 }, 100);
    const roster = [...Array.from({ length: 75 }, (_, i) => peer(station, i)), solo];
    expect(spreadCrowd(roster, station, true).at(-1)).toBe(solo);
  });
});
