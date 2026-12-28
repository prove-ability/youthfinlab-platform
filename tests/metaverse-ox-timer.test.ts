import { describe, expect, it } from "vitest";
import { detectOxPad, OX_PAD_O, OX_PAD_X, PLAYER_SPAWN } from "@repo/utils/metaverse";
import { OxTimer } from "../apps/metaverse/lib/ox-timer";

describe("Classroom OX countdown", () => {
  it("resumes at the original deadline despite late callbacks", () => {
    const timer = new OxTimer(500, PLAYER_SPAWN);
    expect(timer.remaining(500)).toBe(20);
    expect(timer.remaining(13_890)).toBe(7);
    expect(timer.remaining(20_499)).toBe(1);
    expect(timer.remaining(20_500)).toBe(0);
    expect(timer.remaining(90_000)).toBe(0);
  });

  it("accepts the last pad before zero and ignores subsequent steps", () => {
    const timer = new OxTimer(0, PLAYER_SPAWN);
    timer.onPadChange(500, OX_PAD_O);
    timer.onPadChange(19_999, OX_PAD_X);
    timer.onPadChange(20_000, PLAYER_SPAWN);
    timer.onPadChange(20_001, OX_PAD_O);
    expect(detectOxPad(timer.position)).toBe("X");
  });

  it("does not allow moving onto a pad after time ran out outside both", () => {
    const timer = new OxTimer(0, OX_PAD_O);
    timer.onPadChange(19_999, PLAYER_SPAWN);
    timer.onPadChange(22_000, OX_PAD_X);
    expect(detectOxPad(timer.position)).toBeNull();
  });
});
