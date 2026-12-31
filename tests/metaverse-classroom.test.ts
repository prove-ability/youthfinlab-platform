import { describe, expect, it } from "vitest";
import {
  OX_ARENA, OX_PAD_O, OX_PAD_X, PLAYER_SPAWN,
  clearCampusPath, detectOxPad, getCampusFloor, type Point2D,
} from "@repo/utils/metaverse";
import { appendClassMessages, type ClassMessage } from "../apps/metaverse/lib/classroom";
import { CrowdPortraits, isDenseCrowd, mapBubbles, spreadCrowd } from "../apps/metaverse/lib/class-crowd";
import { chatProblem } from "../apps/metaverse/lib/class-text.mjs";

describe("Classroom visibility", () => {
  it("retains a full round of 100 replies in order while limiting map labels", () => {
    const round = Array.from({ length: 100 }, (_, i): ClassMessage => ({
      kind: "chat", id: String(i), from: String(i), nickname: "참여자" + i, text: "준비 " + i, at: 3000 + i,
    }));
    const history = appendClassMessages(round.slice(0, 66), round.slice(66));
    expect(history).toEqual(round);
    expect(appendClassMessages(history, round)).toHaveLength(120);
    const { labels } = mapBubbles(history, "0", 4000, 2);
    expect([...labels.keys()]).toEqual(["99", "98", "0"]);
    expect(mapBubbles(history, "0", 7200, 2).labels.size).toBe(0);
  });

  it("does not revive an older reply when the latest one would cover the local player", () => {
    const view = {
      x: 400, y: 100, width: 390, height: 844, player: { x: 600, y: 500 },
      positions: new Map([["a", { x: 750, y: 600 }]]),
    };
    const yes: ClassMessage = { id: "1", kind: "chat", from: "a", nickname: "하늘", at: 100, text: "네" };
    const no = { ...yes, id: "2", at: 1500, text: "아니요, 다시 생각해 봤어요" };
    expect(mapBubbles([yes], "me", 1600, 2, view).labels.get("a")).toBe("네");
    expect(mapBubbles([yes, no], "me", 1600, 2, view).labels.has("a")).toBe(false);
  });

  it("keeps private poke feedback during a chat burst and expires it before normal text", () => {
    const poke: ClassMessage = { kind: "poke", from: "b", id: "poke", nickname: "하늘", text: "", target: "a", at: 1000 };
    const chat: ClassMessage = { kind: "chat", from: "c", nickname: "별", id: "chat", text: "같이 가요", at: 1100 };
    const active = mapBubbles([poke, chat], "a", 1200, 1);
    expect(active.pokedAt).toBe(1000);
    expect(active.labels.get("a")).toBe("하늘님이 콕!");
    expect(active.labels.get("c")).toBe(chat.text);
    expect([...mapBubbles([poke, chat], "a", 3300, 1).labels.keys()]).toEqual(["c"]);
  });

  it("fills the mobile slots with visible replies, reserving my own bubble even when friends stand close", () => {
    const positions = new Map([
      ["right", { x: 680, y: 504 }], ["left", { x: 520, y: 500 }],
      ["far", { x: 1100, y: 500 }], ["top", { x: 560, y: 160 }],
    ]);
    const view = { x: 400, y: 100, width: 390, height: 844, player: { x: 600, y: 500 }, positions };
    const messages = ["me", "right", "left", "far", "top", "departed"].map((id, i): ClassMessage =>
      ({ id, from: id, kind: "chat", text: id, at: 1000 + i, nickname: id }));
    const { labels, lifts } = mapBubbles(messages, "me", 1400, 2, view);
    expect([...labels.keys()]).toEqual(["left", "right", "me"]);
    expect(lifts.get("left")).toBe(48);
    expect(lifts.get("right")).toBe(52);
    positions.set("right", { x: 532, y: 504 });
    expect(mapBubbles(messages, "me", 1450, 2, view).lifts.get("right")).toBe(100);
    const panned = mapBubbles(messages, "me", 2000, 2, { ...view, x: 840 });
    expect([...panned.labels.keys()]).toEqual(["far", "me"]);
    expect(mapBubbles(messages, "me", 5100, 2, view).labels.size).toBe(0);
  });

  it("skips a bubble obscuring my face and gives its slot to a readable older reply", () => {
    const positions = new Map([
      ["near", { x: 600, y: 600 }], ["other", { x: 800, y: 500 }],
    ]);
    const view = { x: 0, y: 0, width: 1440, height: 960, player: { x: 600, y: 500 }, positions };
    const messages = ["other", "near"].map((id, i): ClassMessage =>
      ({ id, from: id, kind: "chat", text: id, at: 1000 + i, nickname: id }));
    expect([...mapBubbles(messages, "me", 1200, 1, view).labels.keys()]).toEqual(["other"]);
  });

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
  const center = { x: OX_ARENA.x + OX_ARENA.width / 2, y: OX_ARENA.y + OX_ARENA.height / 2 };
  for (const [name, point] of [
    ["O", OX_PAD_O], ["X", OX_PAD_X], ["spawn", PLAYER_SPAWN],
    ["meeting", center],
    ["O edge", { ...center, x: OX_PAD_O.x + OX_PAD_O.width }],
    ["X edge", { ...center, x: OX_PAD_X.x }],
    ["outside O", { x: OX_PAD_O.x + OX_PAD_O.width + 1, y: OX_PAD_O.y }],
    ["outside X", { x: OX_PAD_X.x - 1, y: OX_PAD_X.y + OX_PAD_X.height }],
  ] as const) {
    it("keeps all 100 distinct without changing answers at " + name, () => {
      const roster = group(point);
      const display = spreadCrowd(roster, point);
      expect(new Set([point, ...display].map(p => p.x + ":" + p.y)).size).toBe(100);
      expect(display.every(p => detectOxPad(p) === detectOxPad(point))).toBe(true);
      expect(display.every(p => clearCampusPath(point, p))).toBe(true);
      expect(display.every(p => getCampusFloor(p.y) === getCampusFloor(point.y))).toBe(true);
      expect(roster).toEqual(group(point));
    });
  }

  it("leaves space around the local avatar and keeps the campus lobby in dense rendering mode", () => {
    const display = spreadCrowd(group(center), center);
    expect(isDenseCrowd(display, center, false)).toBe(true);
    expect(display.every(p => Math.abs(p.x - center.x) >= 36 || Math.abs(p.y - center.y) >= 50)).toBe(true);
  });

  it("reserves late roster entries and separates students with opposite answers from spectators", () => {
    const roster = group(center);
    const first = spreadCrowd(roster, center)[0]!;
    Object.assign(roster[96]!, { x: first.x, y: first.y });
    roster[97]!.x = OX_PAD_O.x + OX_PAD_O.width;
    roster[98]!.x = OX_PAD_X.x;
    const display = spreadCrowd(roster, center);
    expect(display[96]).toBe(roster[96]);
    expect(display.map(detectOxPad)).toEqual(roster.map(detectOxPad));
    expect(new Set([center, ...display].map(p => p.x + ":" + p.y)).size).toBe(100);
  });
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
