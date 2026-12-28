import { describe, expect, it } from "vitest";
import { avatarInputSchema } from "../apps/metaverse/lib/avatar-input";
import {
  AVATAR_AGES,
  FREE_AVATAR_CHARACTERS,
  createRandomFreeAvatarStyle,
  customizeAvatar,
  resolveAvatarAppearance,
  sanitizeFreeAvatarEquipped,
} from "@repo/utils/metaverse";

describe("Finplay avatar age", () => {
  it("keeps the four visual choices independent of the learning track", () => {
    expect(AVATAR_AGES.map(({ name }) => name)).toEqual([
      "어린이",
      "청소년",
      "청년",
      "중장년",
    ]);
    for (const { id: age } of AVATAR_AGES) {
      const base = { character: "char-female-f", hat: "hat-beret" };
      const chosen = customizeAvatar(base, { age });
      const dressed = customizeAvatar(chosen, {
        gender: "male",
        face: "long",
        costume: "char-male-d",
      });
      const input = avatarInputSchema.parse({ equipped: dressed });
      const saved = sanitizeFreeAvatarEquipped(input.equipped);
      expect(saved).toEqual({
        ...base,
        appearance: {
          age,
          gender: "male",
          face: "long",
          costume: "char-male-d",
        },
      });
      expect(resolveAvatarAppearance(saved).age).toBe(age);
    }
  });

  it("interprets older or unknown values without modifying existing style choices", () => {
    const legacy = {
      character: "char-male-a",
      appearance: { eyes: "cat" },
    } as const;
    const parsed = avatarInputSchema.parse({ equipped: legacy });
    expect(sanitizeFreeAvatarEquipped(parsed.equipped)).toEqual(legacy);
    expect(resolveAvatarAppearance(legacy)).toMatchObject({
      age: "young",
      eyes: "cat",
    });
    for (const age of ["", "adult", "future", "10", 10, null]) {
      const equipped = JSON.parse(
        JSON.stringify({
          ...legacy,
          appearance: { ...legacy.appearance, age },
        }),
      );
      expect(avatarInputSchema.safeParse({ equipped }).success).toBe(false);
      expect(sanitizeFreeAvatarEquipped(equipped)).toEqual(legacy);
      expect(resolveAvatarAppearance(equipped)).toMatchObject({
        age: "young",
        eyes: "cat",
      });
    }
  });

  it("preserves age on shuffle and keeps robot profiles free of human appearance fields", () => {
    const index = FREE_AVATAR_CHARACTERS.findIndex(
      ({ id }) => id === "char-robot",
    );
    const rollRobot = () => (index + 0.5) / FREE_AVATAR_CHARACTERS.length;
    const robot = createRandomFreeAvatarStyle(rollRobot).equipped;
    expect(robot.character).toBe("char-robot");
    expect(
      sanitizeFreeAvatarEquipped({ ...robot, appearance: { age: "mature" } })
        .appearance,
    ).toBeUndefined();
    for (const { id: age } of AVATAR_AGES) {
      const { equipped } = createRandomFreeAvatarStyle(rollRobot, age);
      expect(equipped.character).not.toBe("char-robot");
      expect(sanitizeFreeAvatarEquipped(equipped).appearance?.age).toBe(age);
    }
  });
});
