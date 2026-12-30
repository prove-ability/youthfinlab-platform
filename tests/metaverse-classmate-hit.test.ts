import { describe, expect, it } from "vitest";
import {
  classmateFrame, findClassmateAt, setPortraitTarget,
} from "../apps/metaverse/lib/classmate-hit";

describe("Yeouido classmate selection", () => {
  it("distinguishes adjacent 18px rows at the station and leaves empty pavement walkable", () => {
    const top = classmateFrame(870, 909, true);
    const bottom = classmateFrame(870, 927, true);
    setPortraitTarget(top, 869.54, 29);
    setPortraitTarget(bottom, 887.54, 29);
    const frames = new Map([["bottom", bottom], ["top", top]]);
    expect(findClassmateAt(frames, 870, 884)).toBe("top");
    expect(findClassmateAt(frames, 870, 902)).toBe("bottom");
    expect(findClassmateAt(frames, 870, 892)).toBe("top");
    expect(findClassmateAt(frames, 870, 894)).toBe("bottom");
    expect(findClassmateAt(frames, 870, 844)).toBeUndefined();
    expect(findClassmateAt(frames, 885, 884)).toBeUndefined();
    expect(top.y).toBe(909);
  });

  it("tracks the painted portrait even while bobbing and ignores culled actors", () => {
    const frame = classmateFrame(870, 909, true);
    const frames = new Map([["actor", frame]]);
    setPortraitTarget(frame, 848, 56);
    expect(findClassmateAt(frames, 870, 849)).toBe("actor");
    setPortraitTarget(frame, 849.5, 56);
    expect(findClassmateAt(frames, 870, 849)).toBeUndefined();
    frame.radius = 0;
    expect(findClassmateAt(frames, 870, frame.hitY)).toBeUndefined();
  });

  it.each([[true, 35], [false, 21]] as const)("keeps full body targets for city=%s", (city, lift) => {
    const frames = new Map([["actor", classmateFrame(400, 500, city)]]);
    const center = 500 - lift;
    expect(findClassmateAt(frames, 428, center)).toBe("actor");
    expect(findClassmateAt(frames, 429, center)).toBeUndefined();
    expect(findClassmateAt(frames, 400, center - 42)).toBe("actor");
    expect(findClassmateAt(frames, 400, center + 43)).toBeUndefined();
  });
});
