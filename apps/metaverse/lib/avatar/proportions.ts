import type { AvatarAppearance } from "@repo/utils/metaverse";

export const HIP_HEIGHT = 0.276;
// Carry the broad or slender silhouette through the hair, glasses and hats,
// even when the jaw is only a few pixels wide on the map.
export const PORTRAIT_WIDTH = {
  classic: 1.06,
  round: 1.116,
  heart: 1.083,
  square: 1.092,
  long: 0.98,
} satisfies Record<AvatarAppearance["face"], number>;

// One silhouette for all human avatars. The sole-to-chin distance is twice
// the height of the unadorned head. Hair and hats may extend above it.
export function proportions({ gender }: AvatarAppearance) {
  const male = gender === "male";
  const hip = HIP_HEIGHT, body = 0.216, neck = 0.012;
  return {
    hip,
    body,
    neck,
    neckWidth: male ? 0.046 : 0.041,
    chin: hip + body + neck,
    head: 0.56,
    shoulder: male ? 0.9 : 0.77,
    shoulderDepth: male ? 0.85 : 0.77,
    taper: male ? 0.105 : 0.07,
    leg: male ? 0.774 : 0.72,
    arm: body * 1.06,
    stance: male ? 0.185 : 0.235,
  };
}

export type Proportions = ReturnType<typeof proportions>;
