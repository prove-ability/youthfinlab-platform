import { Color, CubicBezierCurve3, Vector3, type Group } from "three";
import type { resolveAvatarAppearance } from "@repo/utils/metaverse";
import type { Model, Point } from "./model";

type Look = ReturnType<typeof resolveAvatarAppearance>;
type Path = [Point, Point, Point, Point];
const sides = [-1, 1];
const pi = Math.PI;
const bell = (value: number) => Math.exp(-value * value);
const smoothstep = (value: number) => {
  const f = Math.min(1, Math.max(0, value));
  return f * f * (3 - 2 * f);
};

export function hairStyle(m: Model, head: Group, look: Look, hat?: string) {
  const { hair: cut } = look;
  const male = look.gender === "male";
  const hair = { color: look.hairColor, finish: "hair" } as const;
  const tips = new Color(look.tips).lerp(new Color(look.hairColor), 0.37);
  // A soft, tinted reflection follows each lock. Bake it into the existing
  // vertices so even a crowd of compact avatars uses the same material count.
  const sheen = new Color(look.tips).lerp(new Color("#FFF0DA"), 0.093);
  const underHat = hat === "hat-cap" || hat === "hat-beret" || hat === "hat-bunny";
  const short = ["crop", "part", "side", "curls"].includes(cut);
  const straight = cut === "bob" || cut === "sleek";
  const long = cut === "waves" || cut === "sleek";
  const tied = cut === "buns" || cut === "twins" || cut === "bun";
  const wig = m.group(head, [0, underHat ? 0.023 : 0, 0]);
  if (underHat) wig.scale.set(0.934, 0.837, 0.921);
  const part = cut === "part" || cut === "bun" ? 0.003 : cut === "waves" ? -0.045 : cut === "side" ? 0.09 : 0.058;

  // Broad ribbons with a few smaller ridges sharing the curvature of the outer
  // surface. All shading travels with the strand as the avatar turns.
  function strand(
    parent: Group,
    path: Path,
    width: number,
    depth: number,
    blunt = false,
    tilt = 0,
  ) {
    const curve = new CubicBezierCurve3(
      new Vector3(...path[0]),
      new Vector3(...path[1]),
      new Vector3(...path[2]),
      new Vector3(...path[3]),
    );
    const center = new Vector3(),
      tangent = new Vector3();
    let radius = 0;
    const turn = Math.cos(tilt),
      slope = Math.sin(tilt);
    const small = width < 0.026;
    const count = !m.detail ? 8 : small ? 16 : 32;
    m.shell(parent, hair, count, m.detail ? (small ? 13 : 24) : 8, (a, t, c) => {
      if (!a) {
        curve.getPoint(t, center);
        curve.getTangent(t, tangent);
        tangent.z = 0;
        tangent.normalize();
        const shape = Math.max(0, Math.sin(pi * t));
        radius = blunt ? shape ** 0.31 : shape ** 0.62 * (1.28 - 0.57 * t);
      }
      const sin = Math.sin(a);
      const phase = 6 * a + 0.72 * Math.sin(pi * t + 0.8) + 0.65 * t;
      const groove = m.detail ? (0.5 + 0.5 * Math.cos(phase)) ** 3 : 0;
      const relief = radius * (1 - 0.054 * groove);
      const across = sin * width * relief;
      const z = Math.cos(a) * depth * relief;
      const x = across * turn - z * slope;
      const crest = (t - 0.41 + 0.073 * sin) / 0.106;
      const rim = (0.5 + 0.5 * Math.cos(a + 0.32)) ** 4;
      c.lerp(tips, 0.055 + 0.37 * t * t)
        .lerp(sheen, bell(crest) * (0.047 + 0.18 * rim))
        .multiplyScalar(0.77 + 0.23 * Math.sin(t * pi) - 0.31 * groove);
      const px = center.x + tangent.y * x;
      const y = center.y - tangent.x * x;
      // Compress the roots under a brim without pushing the loose ends
      // through the skin. The hat's lower edge is at y ≈ 0.3 in wig space.
      let front = center.z + z * turn + across * slope;
      if (underHat && parent === wig && front > 0) {
        const limit = 0.266 - 0.49 * Math.max(0, y - 0.24) - 1.8 * px * px;
        front *= 1.105;
        if (front > limit) front = limit + 0.07 * (front - limit);
      }
      return [px, y, front];
    });
  }

  // A single combed cap wraps the crown, temples and nape. Terminate the rim
  // inside the skull; the hairline stays closed when viewed from below.
  m.shell(wig, hair, m.detail ? 144 : 32, m.detail ? (tied ? 58 : 34) : 13, (a, t, c) => {
    const flow = a + (part * 2.8 + 0.122 * Math.sin(2 * a)) * Math.sin(pi * t);
    const sn = Math.sin(flow),
      cs = Math.cos(flow);
    const fringe = smoothstep((cs + 0.07) / 0.85);
    // Keep the roots continuous behind the two curtains in three-quarter view.
    const temple = cut === "part" || cut === "waves" ? 0.31 * bell((Math.abs(sn) - 0.61) / 0.25) : 0;
    const start = -0.22 - 0.59 * smoothstep(-cs * 1.28) + 0.014 * Math.sin(10 * a) + (0.61 - temple) * fringe;
    const latitude = start + (pi / 2 - start) * Math.max(0, (t - 0.057) / 0.943);
    const p = Math.max(0, Math.cos(latitude)),
      q = Math.sin(latitude);
    // The map cap has 32 columns. Keep at least four samples across a lock
    // so its shading stays continuous as the player turns.
    const back = smoothstep((-cs - 0.04) * 1.65);
    const coil = m.detail
      ? 13 * a + 1.56 * Math.sin(3 * a + t) + 0.48 * Math.sin(5 * a) +
        (tied ? 3 * Math.sin(a) * Math.sin(pi * t) : 0)
      : 8 * a + 1.25 * Math.sin(2 * a + t * 2) + (cut === "side" ? 3 * t : 0);
    const furrow = 0.5 + 0.5 * Math.cos(coil);
    const valley = m.detail ? furrow ** 3 : back * furrow ** 2;
    const groove = m.detail ? (0.5 + 0.5 * Math.cos(26 * a + t * 1.32)) ** 4 : 0;
    const edge = 0.74 + 0.26 * smoothstep(t / 0.087);
    // The back of a tied style is pulled diagonally into the two knots.
    // Form these locks in the cap itself to avoid intersecting the neck.
    const gather = tied
      ? smoothstep((-cs - 0.04) * 2.1) * smoothstep(t / 0.12) * smoothstep((0.98 - t) * 3.5)
      : 0;
    const fan = (t - 0.31 * sn * sn - 0.18 * Math.abs(sn)) * (m.detail ? 30 : 20);
    const fold = (0.5 + 0.5 * Math.cos(fan)) ** (m.detail ? 3 : 2);
    const split = bell(sn * 18);
    const pull = gather * (0.039 - (m.detail ? 0.032 : 0.067) * fold - 0.048 * split);
    // Only the crown needs to flatten under a brim. Roll the rear rim down
    // over the nape and turn it back into the skull at the last ring.
    const nape = long || straight ? 0 :
      back * smoothstep(t / 0.067) * smoothstep((0.45 - t) / 0.28);
    const hem = (underHat ? 0.048 : 0.021) + 0.006 * Math.cos(8 * a) - 0.008 * sn * sn;
    const relief = underHat ? 0.015 : m.detail ? 0.046 : 0.074;
    const volume =
      edge * p ** 0.9 * (1 + pull + 0.05 * nape -
        (relief * valley + 0.009 * groove) * p * (1 - 0.8 * gather));
    const y = 0.226 + (straight ? 0.206 : 0.223) * q - nape * hem;
    c.lerp(tips, 0.065 + 0.22 * (1 - t) ** 1.7)
      .lerp(sheen, 0.09 * bell((t - 0.51 + 0.044 * sn) / 0.095));
    c.multiplyScalar(
      0.92 -
        ((m.detail ? 0.22 : 0.38) * valley + 0.1 * groove) * p * (1 - 0.7 * gather) -
        0.14 * (1 - t) -
        gather * ((m.detail ? 0.17 : 0.32) * fold + 0.23 * split),
    );
    return [(short && !hat ? 0.262 : 0.248) * volume * sn, y, -0.016 + 0.224 * volume * cs];
  });

  // Longer styles flow behind the neck and end at a rolled, scalloped hem.
  if (straight || long) {
    const base = long ? -0.122 : 0.026;
    m.shell(wig, hair, m.detail ? 112 : 26, m.detail ? 30 : 12, (a, t, c) => {
      const angle = a + 0.1 * Math.sin(2 * a + t * 5);
      const sn = Math.sin(angle),
        cs = Math.cos(angle);
      const wave =
        cut === "waves" ? 0.022 * Math.cos(3.2 * pi * t + 0.6) : 0.005 * Math.sin(pi * t);
      const groove = (0.5 + 0.5 * Math.cos((m.detail ? 15 : 7) * a + 0.5 * Math.sin(4 * a))) ** 2;
      const r = Math.sin(pi * t) ** 0.17 * (1 - 0.055 * groove);
      const width = 0.255 + wave - 0.06 * smoothstep((t - 0.67) / 0.33);
      const x = width * r * sn;
      // Roll the ends behind the collar instead of converging at the neck.
      const rise = t * (0.44 + 0.56 * smoothstep(t / 0.28));
      const roll = 0.041 * (1 - smoothstep(t / 0.078));
      const y = base + roll + (0.41 - base) * rise + (0.021 * sn * sn + 0.017 * groove) * r * (1 - t);
      const z = -0.115 + 0.143 * r * cs - 0.077 * (1 + r * cs) * smoothstep((0.46 - t) / 0.34);
      c.lerp(tips, 0.06 + 0.37 * (1 - t) ** 2)
        .lerp(sheen, 0.11 * bell((t - 0.61 + 0.08 * sn) / 0.14))
        .multiplyScalar(0.91 - 0.4 * groove);
      return [x, y, z];
    });
  }

  for (const s of sides) {
    if (cut === "waves") {
      // Shift each ribbon out of phase to keep an S-curve on the silhouette.
      for (let layer = 0; layer < 2; layer++) {
        m.shell(wig, hair, m.detail ? 36 : 10, m.detail ? 34 : 14, (a, t, c) => {
          const phase = 3.22 * pi * t - 0.46 - layer * 0.75;
          const groove = (0.5 + 0.5 * Math.cos(6 * a + 0.9 * Math.sin(phase))) ** 4;
          const taper = Math.sin(pi * t) ** 0.53 * (1 - 0.06 * groove);
          const x = s * (0.22 + 0.032 * Math.cos(phase) - layer * 0.019);
          const y = -0.12 + 0.449 * t + 0.027 * layer;
          const z = -0.015 + layer * 0.087 + 0.027 * Math.sin(phase);
          c.lerp(tips, 0.07 + 0.35 * (1 - t) ** 2 + 0.1 * bell((t - 0.47) / 0.065)).multiplyScalar(
            0.93 - 0.23 * groove,
          );
          return [
            x + (0.074 - 0.026 * layer) * taper * Math.sin(a),
            y,
            z + (0.101 - 0.04 * layer) * taper * Math.cos(a),
          ];
        });
      }
    } else if (straight) {
      const length = long ? -0.114 : 0.023;
      strand(
        wig,
        [
          [s * 0.124, 0.39, 0.029],
          [s * 0.213, 0.352, 0.039],
          [s * 0.233, 0.079, 0.036],
          [s * 0.16, length, 0.048],
        ],
        0.064,
        0.109,
        true,
      );
      strand(
        wig,
        [
          [s * 0.156, 0.392, 0.045],
          [s * 0.185, 0.298, 0.115],
          [s * 0.204, 0.086, 0.115],
          [s * 0.162, length + 0.014, 0.078],
        ],
        0.034,
        0.049,
        true,
      );
    }
    // Low sideburns and temple locks turn toward the ear, not straight out of the face.
    strand(
      wig,
      [
        [s * 0.063, 0.421, -0.013],
        [s * 0.206, 0.387, 0.046],
        [s * 0.241, 0.285, 0.068],
        [s * 0.21, male ? 0.16 : 0.149, 0.039],
      ],
      0.053,
      0.092,
      true,
    );
    const lo = short ? (male ? 0.131 : 0.123) : straight ? 0.062 : male ? 0.158 : 0.102;
    strand(
      wig,
      [
        [s * 0.125, 0.359, 0.052],
        [s * 0.187, 0.3, 0.151],
        [s * 0.198, 0.207, 0.132],
        [s * (male ? 0.177 : 0.164), lo, male ? 0.116 : 0.145],
      ],
      0.032,
      0.036,
    );
    if ((!short || !male) && m.detail)
      strand(
        wig,
        [
          [s * 0.163, 0.339, 0.074],
          [s * 0.179, 0.25, 0.147],
          [s * 0.172, 0.198, 0.148],
          [s * 0.187, lo + 0.016, 0.118],
        ],
        0.011,
        0.012,
      );

    if (cut === "twins" || cut === "buns") {
      const twins = cut === "twins";
      const knot = m.group(
        head,
        [s * (twins ? 0.211 : 0.197), twins ? 0.157 : hat ? 0.212 : 0.358, hat ? -0.158 : -0.1],
        [0.22, 0.22 * s, -s * 0.5],
      );
      if (male) knot.scale.setScalar(0.82);
      m.ellipsoid(knot, "#129469", [0, -0.034, 0.016], [0.095, 0.041, 0.087]);
      if (twins) {
        strand(
          knot,
          [
            [0, 0.074, -0.019],
            [s * 0.046, 0.021, -0.035],
            [s * 0.09, -0.178, -0.02],
            [s * 0.008, -0.237, -0.071],
          ],
          0.084,
          0.08,
          true,
        );
        strand(
          knot,
          [
            [0, 0.061, 0.011],
            [s * 0.039, -0.019, 0.083],
            [s * 0.033, -0.157, 0.058],
            [-s * 0.018, -0.207, -0.01],
          ],
          0.054,
          0.052,
        );
      } else {
        // Twist the bun toward its centre and tuck the final turn down into it.
        m.shell(knot, hair, m.detail ? 72 : 20, m.detail ? 30 : 11, (a, t, c) => {
          const p = Math.sin(t * pi),
            angle = a + s * (1.9 * t + 0.26 * Math.sin(pi * t));
          const curl = (0.5 + 0.5 * Math.cos(7 * a + 0.8 * Math.sin(2 * a))) ** 3;
          const r = p ** 0.84 * (1 - 0.091 * curl);
          c.lerp(tips, 0.04 + 0.16 * t + 0.075 * bell((t - 0.535) / 0.079)).multiplyScalar(
            0.88 - 0.23 * curl,
          );
          return [
            0.104 * r * Math.sin(angle),
            0.034 - 0.098 * Math.cos(t * pi) - 0.016 * t ** 12,
            -0.009 + 0.101 * r * Math.cos(angle),
          ];
        });
      }
      if (male) continue;
      const ribbon = m.group(knot, [s * 0.046, -0.031, 0.081], [0.09, s * 0.52, s * 0.46]);
      for (const side of sides)
        m.ellipsoid(
          ribbon,
          "#54eab0",
          [side * 0.028, 0.001, 0.002],
          [0.031, 0.016, 0.013],
          [0, side * -0.27, 0.3 * side],
          0.84,
        );
      m.ellipsoid(
        ribbon,
        { color: "#ffce63", finish: "metal" },
        [0, 0, 0.012],
        [0.014, 0.014, 0.009],
      );
    }
  }

  if (cut === "pony") {
    // Gather three overlapping locks into one rounded ponytail. The outer
    // locks curl back toward the centre, keeping the ends off the shoulders.
    const low = underHat || hat === "hat-crown";
    const tail = m.group(wig, low ? [0, -0.056, -0.07] : [0, 0, 0]);
    if (low) tail.scale.y = 0.73;
    m.ellipsoid(tail, "#FF704D", [0, 0.411, -0.143], [0.089, 0.051, 0.051], [0.25, 0, 0]);
    strand(tail, [
      [0.01, 0.404, -0.165], [0.11, 0.489, -0.307],
      [0.107, 0.076, -0.361], [0.026, 0.025, -0.259],
    ], 0.081, 0.075, true);
    strand(tail, [
      [-0.025, 0.399, -0.164], [-0.103, 0.456, -0.336],
      [-0.119, 0.067, -0.347], [-0.018, 0.011, -0.265],
    ], 0.07, 0.072, true);
    strand(tail, [
      [0.022, 0.411, -0.171], [-0.003, 0.46, -0.329],
      [-0.025, 0.104, -0.423], [0.055, 0.012, -0.283],
    ], 0.072, 0.067);
  }

  if (cut === "bun") {
    // A twisted knot sits on top of the crown, or tucks beneath a hat at
    // the nape. Two tapered wisps follow the temples into a loose S curl.
    const bun = m.group(head, hat ? [0, 0.2, -0.223] : [0, 0.453, -0.055], [-0.2, 0, 0.11]);
    m.shell(bun, hair, m.detail ? 80 : 20, m.detail ? 28 : 12, (a, t, c) => {
      const coil = a + 1.3 * t + 0.41 * Math.sin(pi * t);
      const fold = (0.5 + 0.5 * Math.sin(7 * a)) ** 3;
      const r = Math.sin(t * pi) ** 0.83 * (1 - 0.114 * fold);
      c.lerp(tips, 0.08 + 0.17 * t)
        .lerp(sheen, 0.13 * bell((t - 0.73 + 0.054 * Math.sin(coil)) / 0.105))
        .multiplyScalar(0.86 - 0.27 * fold);
      return [0.137 * r * Math.sin(coil), -0.111 * Math.cos(pi * t) - 0.019 * t ** 13,
        0.114 * r * Math.cos(coil)];
    });
    for (const s of sides) {
      strand(wig, [
        [s * 0.004, 0.398, 0.088], [s * 0.112, 0.416, 0.19],
        [s * 0.132, 0.153, 0.199], [s * 0.26, 0.204, 0.08],
      ], 0.039, 0.033);
      strand(wig, [
        [s * 0.17, 0.244, 0.121], [s * 0.236, 0.034, 0.143],
        [s * 0.125, 0.013, 0.127], [s * 0.17, -0.047, 0.119],
      ], 0.014, 0.016);
      if (m.detail && !underHat) strand(wig, [
        [s * 0.002, 0.34, 0.165], [s * 0.009, 0.245, 0.225],
        [s * 0.013, 0.198, 0.217], [s * 0.063, 0.181, 0.198],
      ], 0.006, 0.008);
    }
  }
  if (cut === "curls") {
    // Each curl twists back into its centre. Changing the winding between
    // neighbours breaks repetition without leaving a hard edge at the tip.
    const curl = (center: Point, angle: number, size: number, index: number) => {
      const coil = m.group(wig, center, [1.27, angle, index * 0.76]);
      m.shell(coil, hair, m.detail ? 36 : 12, m.detail ? 17 : 7, (a, t, c) => {
        const turn = a + (index % 2 === 0 ? 1 : -1) * 2.55 * t;
        const fold = (0.5 + 0.5 * Math.cos(3 * a + 0.72 * Math.sin(a))) ** 3;
        const r = size * Math.sin(t * pi) ** 0.86 * (1 - 0.13 * fold);
        c.lerp(tips, 0.08 + 0.12 * t)
          .lerp(sheen, 0.14 * bell((t - 0.74 + 0.05 * Math.cos(turn)) / 0.13))
          .multiplyScalar(0.9 - 0.18 * fold);
        return [
          r * Math.sin(turn),
          size * (-Math.cos(t * pi) - 0.23 * t ** 10),
          1.05 * r * Math.cos(turn),
        ];
      });
    };
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.054;
      const y = 0.287 + 0.012 * Math.cos(2.66 * i + 0.7) - x * x * 0.46;
      const z = 0.183 - x * x * 2.36;
      curl([x, y, z], i * 0.19, 0.071 + 0.005 * Math.sin(2.38 * i), i);
    }
    if (!underHat && hat !== "hat-crown")
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 0.06;
        curl(
          [x, 0.381 + 0.009 * Math.sin(i * 2.1) - x * x * 0.91, 0.094 - x * x * 1.2],
          x * 3.9,
          0.071,
          i,
        );
      }
  } else if (straight || cut === "crop") {
    const crop = cut === "crop";
    // Stagger the bangs. A softer middle lock and longer edges follow the brow.
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.052,
        z = 0.202 - x * x * 2.04;
      const y = (crop ? (male ? 0.243 : 0.222) : 0.232) +
        (crop ? 0.016 : 0.005) * Math.sin(2.1 * i) - 0.012 * Math.abs(i / 3) ** 3;
      const shift = crop ? 0.024 * Math.cos(1.32 * i) - 0.01 : 0.008 * Math.cos(i);
      strand(
        wig,
        [
          [x * 0.36, 0.401, -0.04],
          [x * 0.68, crop ? 0.444 : 0.461, z - 0.014],
          [x - shift + (crop ? 0.018 : 0), 0.274, z + (crop ? 0.046 : 0.027)],
          [x + shift, y, z - (crop ? 0 : 0.01)],
        ],
        crop ? 0.05 : 0.042,
        0.041,
        !crop,
        0.23 * i,
      );
      if (crop && male && Math.abs(i) < 3) {
        // Overlap the locks and comb them in one direction across the crown.
        const lift = 0.451 - 0.008 * (i + 0.5) ** 2;
        strand(
          wig,
          [
            [x - 0.028, 0.325, z - 0.014],
            [x - 0.035, 0.384, z + 0.038],
            [x + 0.023, lift, z - 0.013],
            [x + 0.079, lift - 0.006, z - 0.097],
          ],
          0.039,
          0.035,
          false,
          0.12,
        );
      }
    }
  } else {
    // Layer the two sides of the part over the cap. The separation line runs
    // from the crown to the temple; the innermost tips hug the forehead.
    for (const s of sides) {
      const gap = part * s;
      // Both halves turn down near the part, then open out along the brow.
      // Keep a small offset so the tips overlap instead of forming a ruler line.
      const bias = (cut === "side" ? 0.051 : 0.016) + (male ? 0.01 : 0) + s * 0.005;
      if (m.detail) {
        strand(
          wig,
          [
            [part + 0.008 * s, 0.392, 0.077],
            [part + 0.017 * s, 0.412, 0.165],
            [part + 0.033 * s, 0.295, 0.21],
            [part + 0.092 * s, 0.238 + bias, 0.161],
          ],
          0.032,
          0.023,
        );
      }
      strand(
        wig,
        [
          [part - s * 0.031, 0.416, -0.04],
          [part + s * 0.108, 0.461, 0.042],
          [s * 0.24, 0.313, 0.128],
          [s * 0.209, male ? 0.2 : 0.161, 0.044],
        ],
        0.068 - gap * 0.19,
        0.075,
        true,
      );
      strand(
        wig,
        [
          [part - s * 0.024, 0.413, 0.046],
          [part + s * 0.115, 0.423, 0.146],
          [s * 0.197, 0.32, 0.174],
          [s * 0.22, male ? 0.211 : 0.179, 0.097],
        ],
        0.057 - gap * 0.14,
        0.048,
      );
      strand(
        wig,
        [
          [part - s * 0.002, 0.408, 0.076],
          [part + s * 0.018, 0.36, 0.204],
          [s * 0.113, 0.251 + bias, 0.211],
          [s * 0.186, 0.206, 0.142],
        ],
        0.048 - gap * 0.087,
        0.036,
      );
      if (gap < 0.032) {
        if (m.detail && !underHat && cut !== "side" && cut !== "bun") {
          // A loose strand breaks the hard edge where the bangs meet the brow.
          strand(wig, [
            [part, 0.35, 0.167], [part + s * 0.009, 0.246, 0.226],
            [s * 0.049, 0.183 + bias, 0.215], [s * 0.122, 0.187 + bias, 0.174],
          ], 0.007, 0.009);
        }
        strand(
          wig,
          [
            [part, 0.388, 0.103],
            [part + s * 0.013, 0.294, 0.231],
            [s * 0.069, 0.22 + bias, 0.227],
            [s * 0.169, 0.195 + bias, 0.145],
          ],
          0.039,
          0.029,
        );
      }
    }
  }

  if (cut === "side") {
    // Keep the roots continuous across the exposed part, even in profile.
    strand(wig, [
      [0.087, 0.386, -0.012], [0.104, 0.421, 0.12],
      [0.085, 0.368, 0.177], [0.067, 0.31, 0.15],
    ], 0.048, 0.048, true);
    // Layered locks sweep across the forehead from a deep side part.
    strand(wig, [
      [0.083, 0.386, 0.089], [-0.005, 0.482, 0.165],
      [-0.127, 0.221, 0.228], [-0.261, 0.258, 0.086],
    ], 0.061, 0.055);
    strand(wig, [
      [0.082, 0.367, 0.138], [-0.03, 0.38, 0.232],
      [0.045, 0.205, 0.221], [-0.074, 0.196, 0.206],
    ], 0.042, 0.034);
    strand(wig, [
      [0.079, 0.362, 0.121], [0.181, 0.39, 0.176],
      [0.165, 0.214, 0.201], [0.082, 0.239, 0.201],
    ], 0.032, 0.039);
    strand(wig, [
      [0.071, 0.384, 0.129], [-0.075, 0.442, 0.242],
      [-0.13, 0.177, 0.228], [-0.225, 0.253, 0.132],
    ], 0.041, 0.044);
    strand(wig, [
      [0.037, 0.386, 0.139], [-0.07, 0.36, 0.253],
      [-0.05, 0.213, 0.208], [-0.15, 0.213, 0.182],
    ], 0.036, 0.039);
    if (!underHat) {
      if (m.detail) {
        // Let the two tips separate slightly as they curl away from the fringe.
        strand(wig, [
          [0.055, 0.35, 0.194], [0.002, 0.303, 0.253],
          [0.048, 0.206, 0.23], [-0.045, 0.187, 0.212],
        ], 0.009, 0.009);
        strand(wig, [
          [0.075, 0.365, 0.155], [-0.052, 0.431, 0.231],
          [-0.087, 0.226, 0.26], [-0.201, 0.234, 0.157],
        ], 0.013, 0.014);
      }
      for (const s of sides) {
        strand(wig, [
          [s * 0.074, 0.391, 0.07], [s * 0.213, 0.429, 0.122],
          [s * 0.176, 0.198, 0.167], [s * 0.286, 0.271, 0.092],
        ], 0.042, 0.053);
      }
      strand(wig, [
        [0.071, 0.387, 0.073], [0.01, 0.499, 0.189],
        [-0.085, 0.327, 0.251], [-0.189, 0.348, 0.18],
      ], 0.037, 0.03);
      strand(wig, [
        [0.089, 0.369, 0.085], [0.035, 0.544, 0.105],
        [-0.11, 0.341, 0.153], [-0.222, 0.402, 0.071],
      ], 0.046, 0.048);
    }
  }

  if (!male && !hat && ["buns", "sleek", "bob", "twins"].includes(cut)) {
    const pin = m.group(head, [0.152, 0.304, straight ? 0.19 : 0.195], [-0.35, 0.6, -0.71]);
    for (const i of [0, 1]) {
      const offset = i ? -0.021 : 0;
      m.ellipsoid(
        pin,
        { color: "#ffc454", finish: "metal" },
        [0, offset, 0],
        [0.038 - 0.008 * i, 0.008, 0.008],
        undefined,
        0.68,
      );
      if (m.detail)
        m.ellipsoid(
          pin,
          i ? "#fcf1b5" : "#ffb41d",
          [0, offset, 0.005],
          [0.034 - 0.008 * i, 0.005, 0.004],
          undefined,
          0.68,
        );
    }
  }
}
