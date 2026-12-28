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

  it.each([
    ["arrowup", 0, -1], ["arrowdown", 0, 1], ["arrowleft", -1, 0], ["arrowright", 1, 0],
    ["w", 0, -1], ["s", 0, 1], ["a", -1, 0], ["d", 1, 0],
  ] as const)("takes one step for a %s tap entirely between frames", (key, dx, dy) => {
    const keys = new CampusPad();
    expect(keys.pressKey(key)).toBe(true);
    keys.release(key);
    expect(keys.sample(24)).toEqual({ dx, dy, stride: 16 });
    expect(keys.sample(24)).toBeUndefined();
  });

  it("deducts travel before release and never restarts the step on key repeat", () => {
    const keys = new CampusPad();
    keys.pressKey("d");
    expect(keys.sample(6)?.stride).toBe(6);
    keys.pressKey("d");
    keys.release("d");
    expect(keys.sample(6)?.stride).toBe(10);
    expect(keys.sample(6)).toBeUndefined();
    keys.pressKey("w");
    keys.sample(24);
    keys.release("w");
    expect(keys.sample(24)).toBeUndefined();
  });

  it("keeps simultaneous physical keys independent and clears buffered taps on blur", () => {
    const keys = new CampusPad();
    expect(keys.pressKey("e")).toBe(false);
    keys.pressKey("w");
    keys.pressKey("arrowup");
    keys.pressKey("a");
    keys.release("w");
    expect(keys.sample(4)).toEqual({ dx: -1, dy: -1, stride: 4 });
    keys.release("a");
    keys.release("arrowup");
    expect(keys.sample(4)).toBeUndefined();
    keys.pressKey("s");
    keys.release("s");
    keys.clear();
    expect(keys.sample(4)).toBeUndefined();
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

  it("delivers a tap between frames only once, even after implicit capture loss", () => {
    const pad = new CampusPad();
    pad.update(1, "left");
    expect(pad.release(1)).toEqual({ dx: 0, dy: 0 });
    expect(pad.update(1)).toBeUndefined(); // lostpointercapture after pointerup
    expect(pad.sample(24, false)).toEqual({ dx: -1, dy: 0, stride: 16 });
    expect(pad.sample(24, false)).toBeUndefined();
  });

  it("finishes only the missing distance and never extends a long hold", () => {
    const pad = new CampusPad();
    pad.update(1, "right");
    expect(pad.sample(4, false)?.stride).toBe(4);
    expect(pad.sample(4, false)?.stride).toBe(4);
    pad.release(1);
    expect(pad.sample(4, false)).toEqual({ dx: 1, dy: 0, stride: 8 });
    expect(pad.sample(4, false)).toBeUndefined();

    pad.update(2, "down");
    expect(pad.sample(24, false)?.stride).toBe(24);
    expect(pad.sample(24, false)?.stride).toBe(24);
    pad.release(2);
    expect(pad.sample(24, false)).toBeUndefined();
  });

  it("discards cancelled input and clears pending taps on interruption", () => {
    const pad = new CampusPad();
    pad.update(1, "up");
    pad.update(1); // pointercancel or unexpected capture loss
    pad.release(1);
    expect(pad.sample(4, false)).toBeUndefined();
    pad.update(2, "right");
    pad.release(2);
    pad.clear(); // blur, visibility change or a modal
    expect(pad.sample(4, false)).toBeUndefined();
  });

  it("gives keyboard input priority and does not replay stale taps", () => {
    const pad = new CampusPad();
    pad.update(1, "left");
    pad.release(1);
    expect(pad.sample(4, true)).toBeUndefined();
    expect(pad.sample(4, false)).toBeUndefined();
    pad.update("keyboard", "right");
    expect(pad.sample(4, false)).toEqual({ dx: 1, dy: 0, stride: 4 });
    pad.update("keyboard");
    expect(pad.sample(4, false)).toBeUndefined();
  });

  it("preserves held diagonals without extra steps after a slide or multitouch", () => {
    const pad = new CampusPad();
    pad.update(1, "down");
    pad.update(1, "up");
    pad.release(1);
    expect(pad.sample(4, false)).toBeUndefined();
    pad.update(2, "up");
    pad.update(3, "right");
    expect(pad.sample(4, false)).toEqual({ dx: 1, dy: -1, stride: 4 });
    pad.release(3);
    expect(pad.sample(4, false)).toEqual({ dx: 0, dy: -1, stride: 4 });
    pad.release(2);
    expect(pad.sample(4, false)).toBeUndefined();
  });
});
