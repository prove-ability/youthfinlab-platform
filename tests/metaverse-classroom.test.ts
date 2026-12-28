import { describe, expect, it } from "vitest";
import { OX_PAD_O, OX_PAD_X, PLAYER_SPAWN, detectOxPad, type Point2D } from "@repo/utils/metaverse";
import { spreadCrowd } from "../apps/metaverse/lib/class-crowd";
import { chatProblem } from "../apps/metaverse/lib/class-text.mjs";

describe("Classroom visibility", () => {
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
