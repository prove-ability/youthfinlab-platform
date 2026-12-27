import { describe, expect, it } from "vitest";
import { CampusPad, campusKey, padDirectionAt } from "../apps/metaverse/lib/campus-pad";

describe("Campus keyboard", () => {
  it.each([
    ["KeyW", "ㅈ", "w"], ["KeyA", "ㅁ", "a"], ["KeyS", "ㄴ", "s"],
    ["KeyD", "ㅇ", "d"], ["KeyE", "ㄷ", "e"], ["KeyW", "Process", "w"],
    ["ArrowUp", "ArrowUp", "arrowup"], ["", "S", "s"], ["Space", " ", " "],
  ])("normalizes %s/%s on both press and release", (code, key, expected) => {
    expect(campusKey({ code, key })).toBe(expected);
  });
});

describe("Campus direction pad", () => {
  it("follows the inverted T layout and turns across its empty corners", () => {
    const grid = { left: 12, top: 730, width: 156, height: 102 };
    const at = (x: number, y: number) => padDirectionAt(grid, x, y);
    expect(at(90, 754)).toBe("up");
    expect(at(36, 754)).toBe("left");
    expect(at(144, 754)).toBe("right");
    expect(at(36, 808)).toBe("left");
    expect(at(90, 808)).toBe("down");
    expect(at(144, 808)).toBe("right");
  });

  it("changes direction on a slide and ignores repeated positions and releases", () => {
    const pad = new CampusPad();
    expect(pad.update(5, "up")).toEqual({ dx: 0, dy: -1 });
    expect(pad.update(5, "up")).toBeUndefined();
    expect(pad.update(5, "right")).toEqual({ dx: 1, dy: 0 });
    expect(pad.update(5)).toEqual({ dx: 0, dy: 0 });
    expect(pad.update(5)).toBeUndefined();
    expect(pad.has(5)).toBe(false);
  });

  it("keeps the remaining direction when one finger lifts or is cancelled", () => {
    const pad = new CampusPad();
    pad.update(10, "up");
    expect(pad.update(20, "left")).toEqual({ dx: -1, dy: -1 });
    expect(pad.update(10)).toEqual({ dx: -1, dy: 0 });
    expect(pad.update(30, "right")).toEqual({ dx: 0, dy: 0 });
    expect(pad.update(20)).toEqual({ dx: 1, dy: 0 });
    expect(pad.update(30)).toEqual({ dx: 0, dy: 0 });
  });

  it("clears all input on focus loss before accepting a new gesture", () => {
    const pad = new CampusPad();
    pad.update(3, "left");
    pad.update("keyboard", "down");
    expect(pad.clear()).toEqual({ dx: 0, dy: 0 });
    expect(pad.has(3)).toBe(false);
    expect(pad.update("keyboard")).toBeUndefined();
    expect(pad.update(4, "up")).toEqual({ dx: 0, dy: -1 });
  });
});
