import { describe, expect, it } from "vitest";
import { OX_PAD_O, OX_PAD_X, PLAYER_SPAWN, detectOxPad, type Point2D } from "@repo/utils/metaverse";
import { CrowdPortraits, isDenseCrowd, spreadCrowd } from "../apps/metaverse/lib/class-crowd";
import { chatProblem } from "../apps/metaverse/lib/class-text.mjs";

describe("Classroom visibility", () => {
  it("keeps a stationary group of 13 stable across the 3D ranking bonus and small position changes", () => {
    const me = { x: 0, y: 0 };
    const peers = Array.from({ length: 12 }, (_, i) => ({ x: 38 * (i % 4 + 1), y: 32 * Math.floor(i / 4) }));
    let dense = false;
    const step = (distance: number) => (dense = isDenseCrowd([...peers, { x: distance, y: 0 }], me, dense));
    expect([220, 220, 220, 220].map(step)).toEqual([false, false, false, false]);
    expect([199, 201, 220, 245, 220].map(step)).toEqual([true, true, true, false, false]);
    expect(isDenseCrowd(peers, me, true)).toBe(false);
  });

  it("upgrades a cached fallback after WebGL starts and reuses the portrait on subsequent restores", () => {
    const callbacks: ((value: string) => void)[] = [];
    const sprites = new CrowdPortraits<string>(() => "canvas", (_, __, ready) => callbacks.push(ready));
    const outfit = { appearance: { hair: "crop" as const } };
    const draw = (ready: boolean) => sprites.get("#abcdef", outfit, ready);
    expect(draw(false)).toBe("canvas");
    expect(callbacks).toHaveLength(0);
    sprites.restored();
    for (let i = 0; i < 60; i++) expect(draw(true)).toBe("canvas");
    expect(callbacks).toHaveLength(1);
    callbacks[0]!("crop");
    sprites.restored();
    expect(draw(true)).toBe("crop");
    expect(callbacks).toHaveLength(1);
  });

  it("retries an unfinished portrait only when visible after recovery and ignores the old callback", () => {
    const callbacks: ((value: string) => void)[] = [];
    const sprites = new CrowdPortraits<string>(() => "canvas", (_, __, ready) => callbacks.push(ready));
    const outfit = { hat: "hat-beret" };
    const draw = () => sprites.get("#abcdef", outfit, true);
    expect(draw()).toBe("canvas");
    sprites.restored();
    expect(callbacks).toHaveLength(1);
    expect(draw()).toBe("canvas");
    callbacks[0]!("late");
    expect(draw()).toBe("canvas");
    callbacks[1]!("restored");
    expect(draw()).toBe("restored");
    expect(callbacks).toHaveLength(2);
  });

  const group = ({ x, y }: Point2D) => Array.from({ length: 99 }, (_, i) => ({
    x, y, profileId: String(i), nickname: "참가자" + i, avatarColor: "#ffc49d",
    equipped: {}, emote: null, emoteAt: null,
  }));
  for (const [name, point] of [["O", OX_PAD_O], ["X", OX_PAD_X], ["spawn", PLAYER_SPAWN]] as const) {
    it("keeps all 100 distinct without changing answers at " + name, () => {
      const roster = group(point);
      const display = spreadCrowd(roster, point);
      expect(new Set([point, ...display].map(p => p.x + ":" + p.y)).size).toBe(100);
      expect(display.every(p => detectOxPad(p) === detectOxPad(point))).toBe(true);
      expect(roster).toEqual(group(point));
    });
  }
});

describe("Class chat", () => {
  it.each(["", " ".repeat(5), "가".repeat(101), "  test @ example.kr", "www.example.com",
    "０１０ １２３４ ５６７８", "010-1234-5678", "https://example.org", "https://내학교.한국",
    "010\u200b 1234 5678"])("rejects empty, overlong or private contact text %s", value => {
    expect(chatProblem(value)).toBeTruthy();
  });
  it.each(["수업 시작할까요?", "1,000,000원", "투자 수익은 7.5%입니다", "좋아요! 👋", "한".repeat(100)])(
    "accepts normal classroom discussion %s", value => expect(chatProblem(value)).toBeNull(),
  );
});
