import type { AvatarAppearance } from "@repo/utils/metaverse";

// Keep the map footprint and eye-level camera stable while moving the hips
// down. Measure the head from chin to the close-fitting hair cap, before hats.
export const HIP_HEIGHT = 0.224;
const height = 0.756;
const headHeight = height / 2.3;
const crown = 0.449;
export const EYE_HEIGHT = 0.138;

// Carry the broad or slender silhouette through the hair, glasses and hats,
// even when the jaw is only a few pixels wide on the map.
export const PORTRAIT_WIDTH = {
  classic: 1.1,
  round: 1.17,
  heart: 1.122,
  square: 1.122,
  long: 1.01,
} satisfies Record<AvatarAppearance["face"], number>;

export function proportions({ gender }: AvatarAppearance) {
  const male = gender === "male";
  // Tuck the chin into the raised collar, including on a nod.
  const hip = HIP_HEIGHT, neck = -0.003;
  const chin = height - headHeight, body = chin - hip - neck;
  return {
    hip,
    body,
    neck,
    neckWidth: male ? 0.052 : 0.048,
    chin,
    head: headHeight / crown,
    shoulder: male ? 0.97 : 0.9,
    shoulderDepth: male ? 1 : 0.94,
    taper: male ? 0.026 : 0.018,
    leg: male ? 1.023 : 0.975,
    arm: body * 0.914,
    stance: male ? 0.33 : 0.359,
  };
}

export type Proportions = ReturnType<typeof proportions>;
