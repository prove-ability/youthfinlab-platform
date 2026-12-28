import { describe, expect, it } from "vitest";
import { avatarInputSchema } from "../apps/metaverse/lib/avatar-input";
import {
  FREE_AVATAR_CHARACTERS,
  createRandomFreeAvatarStyle,
  customizeAvatar,
  resolveAvatarAppearance,
  sanitizeFreeAvatarEquipped,
} from "@repo/utils/metaverse";

describe("Finplay legacy avatar appearance", () => {
  it.each(["child", "teen", "young", "mature"])("ignores the retired %s setting and preserves the outfit", (age) => {
    const appearance = { gender: "male", face: "long", eyes: "cat", hair: "curls", costume: "char-male-d" } as const;
    const outfit = { character: "char-female-f", hat: "hat-beret", appearance };
    const legacy = { ...outfit, appearance: { ...appearance, age } };
    const parsed = avatarInputSchema.parse({ equipped: legacy });
    expect(parsed.equipped).toEqual(outfit);
    expect(sanitizeFreeAvatarEquipped(legacy)).toEqual(outfit);
    expect(resolveAvatarAppearance(legacy)).toEqual(resolveAvatarAppearance(outfit));
    expect(customizeAvatar(legacy, { eyes: "sparkle" })).toEqual({
      ...outfit,
      appearance: { ...appearance, eyes: "sparkle" },
    });
    expect(legacy.appearance.age).toBe(age);
  });

  it("discards an empty legacy appearance while keeping accessories", () => {
    const outfit = { character: "char-female-f", pet: "pet-sprout" };
    const input = avatarInputSchema.parse({ equipped: { ...outfit, appearance: { age: "teen" } } });
    expect(sanitizeFreeAvatarEquipped(input.equipped)).toStrictEqual(outfit);
  });

  it("keeps random outfits free of age choices and robot profiles free of human traits", () => {
    FREE_AVATAR_CHARACTERS.forEach(({ id }, index) => {
      const { equipped } = createRandomFreeAvatarStyle(() => (index + 0.5) / FREE_AVATAR_CHARACTERS.length);
      expect(equipped.character).toBe(id);
      expect(resolveAvatarAppearance(equipped)).not.toHaveProperty("age");
      expect(equipped).not.toHaveProperty("appearance.age");
      if (id === "char-robot") expect(equipped.appearance).toBeUndefined();
    });
  });
});
