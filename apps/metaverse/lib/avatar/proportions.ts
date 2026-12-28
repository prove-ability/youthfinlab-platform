import type { AvatarAge, AvatarAppearance } from "@repo/utils/metaverse";

// Heights are measured from the sole to the hip, then from the hip to the
// base of the neck. Widths are relative to the original garment patterns.
const cuts = {
  child:  { hip: 0.196, body: 0.175, neck: 0.002, shoulder: 0.75, leg: 0.735, head: 0.704, stance: 0.34, cadence: 1.14 },
  teen:   { hip: 0.268, body: 0.207, neck: 0.008, shoulder: 0.674, leg: 0.67, head: 0.589, stance: 0.255, cadence: 1.06 },
  young:  { hip: 0.317, body: 0.233, neck: 0.014, shoulder: 0.734, leg: 0.677, head: 0.496, stance: 0.20, cadence: 1 },
  mature: { hip: 0.334, body: 0.264, neck: 0.017, shoulder: 0.866, leg: 0.783, head: 0.468, stance: 0.139, cadence: 0.96 },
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
