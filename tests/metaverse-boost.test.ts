import { describe, expect, it } from "vitest";
import { detectSpeedPad, PLAYER_SPAWN, SPEED_BOOST_PADS } from "@repo/utils/metaverse";
import { CampusBoost } from "../apps/metaverse/lib/campus-boost";

describe("Campus speed pads", () => {
  it("holds one charge without replaying effects, even with the menu open", () => {
    const boost = new CampusBoost();
    expect(boost.active(0)).toBe(false);
    expect(boost.update(0, true, true)).toBeUndefined();
    expect(boost.update(10, true, false)).toBe("ready");
    expect(boost.update(2200, true, false)).toBeUndefined();
    expect(boost.update(6000, true, true)).toBeUndefined();
    expect(boost.update(9000, true, false)).toBeUndefined();
    expect(boost.active(9010)).toBe(true);
  });

  it("starts the full 2.6 seconds on exit and goes idle exactly once", () => {
    const boost = new CampusBoost();
    boost.update(100, true, false);
    expect(boost.update(5100, false, false)).toBe("running");
    expect(boost.update(7699, false, false)).toBeUndefined();
    expect(boost.active(7699)).toBe(true);
    expect(boost.active(7700)).toBe(false);
    expect(boost.update(7700, false, false)).toBe("idle");
    expect(boost.update(7800, false, false)).toBeUndefined();
  });

  it("recharges on reentry, then respects elapsed time after a modal", () => {
    const boost = new CampusBoost();
    boost.update(0, true, false);
    boost.update(100, false, false);
    expect(boost.update(500, true, false)).toBe("ready");
    expect(boost.update(950, false, false)).toBe("running");
    expect(boost.active(2700)).toBe(true);
    expect(boost.update(4500, false, true)).toBeUndefined();
    expect(boost.active(4500)).toBe(false);
    expect(boost.update(4501, false, false)).toBe("idle");
  });

  it.each(SPEED_BOOST_PADS)("detects $id at the largest permitted stride", ({ rect }) => {
    const boost = new CampusBoost();
    const steps = [];
    for (let y = rect.y - 1; y < rect.y + rect.height + 60; y += 28) {
      const onPad = !!detectSpeedPad({ x: rect.x + rect.width / 2, y });
      const next = boost.update(y, onPad, false);
      if (next) steps.push(next);
    }
    expect(steps).toEqual(["ready", "running"]);
  });

  it("keeps the tutorial pad reachable directly south of spawn", () => {
    expect(detectSpeedPad(PLAYER_SPAWN)).toBeNull();
    expect(detectSpeedPad({ x: PLAYER_SPAWN.x, y: 873 })?.id).toBe("boost-south");
  });
});
