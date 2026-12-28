import type { AvatarAge, AvatarAppearance } from "@repo/utils/metaverse";

// Heights are measured from the sole to the hip, then from the hip to the
// base of the neck. Widths are relative to the original garment patterns.
const cuts = {
  child:  { hip: 0.214, body: 0.181, neck: 0.002, shoulder: 0.77, leg: 0.76, head: 0.696, stance: 0.32 },
  teen:   { hip: 0.278, body: 0.212, neck: 0.009, shoulder: 0.70, leg: 0.69, head: 0.57, stance: 0.24 },
  young:  { hip: 0.314, body: 0.238, neck: 0.014, shoulder: 0.72, leg: 0.67, head: 0.48, stance: 0.21 },
  mature: { hip: 0.329, body: 0.252, neck: 0.016, shoulder: 0.84, leg: 0.756, head: 0.458, stance: 0.145 },
} satisfies Record<AvatarAge, Record<string, number>>;

export function proportions({ gender, age }: AvatarAppearance) {
  const cut = cuts[age];
  const male = gender === "male";
  const adult = age === "young" || age === "mature";
  const shoulder = cut.shoulder * (male ? (adult ? 1.2 : 1.105) : 1);
  const body = cut.body * (male ? 1.035 : 1);
  return {
    ...cut,
    shoulder,
    body,
    taper: adult ? (male ? 0.12 : 0.085) : 0,
    neckWidth: adult ? (male ? 0.043 : 0.04) : 0.046,
    shoulderDepth: cut.shoulder * (male ? 1.09 : 1),
    leg: cut.leg * (male ? 1.08 : 1),
    arm: body * (adult ? 1.1 : 1.02),
    head: cut.head * (male ? 0.98 : 1),
    chin: cut.hip + body + cut.neck,
  };
}

export type Proportions = ReturnType<typeof proportions>;
