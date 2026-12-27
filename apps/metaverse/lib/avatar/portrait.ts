import { Color, Group } from "three";
import {
  resolveAvatarAppearance,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import type { Model, Point } from "./model";
import { hairStyle } from "./hair";
import { robot } from "./robot";

type Look = ReturnType<typeof resolveAvatarAppearance>;
const glint = { color: "#fffefa", finish: "light" } as const;
const ink = "#24142b";
const eyeY = 0.177;
const centerY = 0.206;
const radiusY = 0.197;
const exponent = 2.32;
const sides = [-1, 1];
const smooth = (x: number) => Math.exp(-x * x);
const clamp = (v: number) => Math.max(0, Math.min(v, 1));

// A soft oval above the temples, fuller cheeks and a narrower chin. All facial
// features use the same curved surface as a reference, including at the edges.
function width(y: number) {
  return 0.221 * (1 - 0.16 * clamp((0.142 - y) / 0.132) ** 1.6);
}

function sculpt(x: number, y: number) {
  const ax = Math.abs(x);
  const nose =
    smooth(x / 0.016) *
    (0.0095 * smooth((y - 0.139) / 0.012) +
      0.004 * smooth((y - 0.149) / 0.028));
  const cheek =
    0.005 * smooth((ax - 0.11) / 0.058) * smooth((y - 0.114) / 0.042);
  const orbit =
    0.005 * smooth((ax - 0.085) / 0.043) * smooth((y - eyeY) / 0.046);
  return nose + cheek - orbit;
}

function depth(x: number, y: number) {
  const radius =
    1 -
    Math.abs(x / width(y)) ** exponent -
    Math.abs((y - centerY) / radiusY) ** exponent;
  return 0.195 * Math.max(0, radius) ** (1 / exponent) + sculpt(x, y);
}

function face(m: Model, head: Group, look: Look) {
  const skin = { color: look.skin, finish: "skin" } as const;
  const rose = new Color(look.skin).multiply(new Color("#ff7168"));
  const ear = "#" + new Color(look.skin).lerp(rose, 0.52).getHexString();
  // Densify the front around the nose and lips without increasing the hidden half.
  m.shell(head, skin, m.detail ? 128 : 32, m.detail ? 68 : 18, (a, t, c) => {
    const theta = a - 0.48 * Math.sin(a);
    const u = Math.cos(Math.PI * (1 - t));
    const y = centerY + radiusY * u;
    const r = Math.max(0, 1 - Math.abs(u) ** exponent) ** (1 / exponent);
    const sx = Math.sin(theta),
      cz = Math.cos(theta);
    const rr =
      r /
      (Math.abs(sx) ** exponent + Math.abs(cz) ** exponent) ** (1 / exponent);
    const x = width(y) * rr * sx;
    let z = 0.195 * rr * cz;
    if (z > 0) {
      z += sculpt(x, y);
      const ax = Math.abs(x);
      const cheeks = smooth((ax - 0.12) / 0.051) * smooth((y - 0.119) / 0.029);
      const sockets = smooth((ax - 0.085) / 0.059) * smooth((y - 0.19) / 0.049);
      const nose = smooth(x / 0.022) * smooth((y - 0.135) / 0.015);
      const lips = smooth(x / 0.036) * smooth((y - 0.091) / 0.015);
      c.lerp(rose, 0.59 * cheeks + 0.21 * sockets + 0.24 * nose + 0.27 * lips);
      const bangs =
        look.hair === "bob" || look.hair === "sleek" || look.hair === "curls";
      const fringe = (bangs ? 0.248 : 0.289) - 0.044 * (ax / 0.168) ** 2;
      const shade =
        0.42 * clamp((y - fringe + 0.034) * 18) +
        0.19 * clamp((ax - 0.139) * 14);
      c.multiplyScalar(1 - 0.27 * sockets - shade - 0.13 * lips);
      c.multiplyScalar(
        1 + 0.22 * smooth(x / 0.01) * smooth((y - 0.144) / 0.006),
      );
    }
    c.lerp(rose, 0.19 * clamp((0.117 - y) * 10));
    return [x, y, z];
  });

  for (const s of sides) {
    if (!["bob", "waves", "sleek"].includes(look.hair)) {
      const pinna = m.group(
        head,
        [s * 0.211, 0.155, 0.021],
        [0, s * 0.57, -s * 0.26],
      );
      m.ellipsoid(pinna, skin, [0, 0, 0], [0.035, 0.044, 0.036]);
      if (m.detail) {
        m.ellipsoid(
          pinna,
          { color: ear, finish: "skin" },
          [s * 0.005, 0.003, 0.025],
          [0.022, 0.029, 0.012],
        );
        m.ellipsoid(
          pinna,
          skin,
          [-s * 0.007, -0.005, 0.033],
          [0.011, 0.015, 0.008],
        );
      }
    }
    // Two tiny glossy accents on the high point of each cheek.
    if (m.detail) {
      const tint =
        "#" +
        new Color(look.skin).lerp(new Color("#ffeac6"), 0.35).getHexString();
      for (let i = 0; i < 2; i++) {
        const x = s * (0.126 + 0.009 * i),
          y = 0.121 + 0.003 * i;
        m.ellipsoid(
          head,
          { color: tint, finish: "skin" },
          [x, y, depth(x, y)],
          [0.0027 - i * 0.0006, 0.002, 0.0024],
        );
      }
    }
  }
  if (!m.detail) m.ellipsoid(head, skin, [0, 0.138, 0.19], [0.013, 0.01, 0.01]);
  else {
    const tip =
      "#" +
      new Color(look.skin).lerp(new Color("#fff0dc"), 0.27).getHexString();
    m.ellipsoid(
      head,
      { color: tip, finish: "skin" },
      [-0.002, 0.142, depth(-0.002, 0.142)],
      [0.0041, 0.0019, 0.001],
    );
  }
}

// Radial strokes follow the face instead of sitting on a flat decal. A smooth
// taper rolls sharp corners back into the skin at the ends of the smile.
function smile(m: Model, head: Group) {
  const lip = new Color("#e56870");
  const top = new Color("#46132e");
  m.shell(head, "#78203a", m.detail ? 48 : 16, m.detail ? 10 : 3, (a, r, c) => {
    const u = r * Math.sin(a),
      v = r * Math.cos(a);
    const x = 0.035 * u;
    const y = 0.096 + 0.012 * u * u + v * 0.01 * (1 - 0.28 * u * u);
    c.lerp(top, clamp(0.48 + v)).lerp(
      lip,
      clamp((-v - 0.25) * 5) * clamp((0.94 - r) * 5),
    );
    return [x, y, depth(x, y) + 0.0015 + 0.002 * (1 - r * r)];
  });
  if (m.detail) {
    const bottom =
      "#" +
      new Color("#ff9895").lerp(new Color("#fff4ce"), 0.25).getHexString();
    m.ellipsoid(
      head,
      bottom,
      [0, 0.082, depth(0, 0.082) + 0.0003],
      [0.009, 0.0013, 0.0016],
      [0.35, 0, 0],
    );
  }
}

function brow(m: Model, head: Group, s: number, look: Look) {
  const girl = look.gender === "female";
  const low = look.eyes === "cool";
  const c = new Color(look.hairColor).lerp(new Color("#241426"), 0.48);
  c.multiplyScalar(0.61);
  const point = (x: number, y: number): Point => [
    s * x,
    y,
    depth(x, y) + 0.001,
  ];
  m.sweep(
    head,
    "#" + c.getHexString(),
    [
      point(0.052, low ? 0.222 : 0.235),
      point(0.063, low ? 0.225 : girl ? 0.25 : 0.242),
      point(0.102, 0.253),
      point(0.118, 0.229),
    ],
    girl ? 0.005 : 0.0076,
    0.004,
  );
}

function sculptEye(m: Model, eyes: Group, side: number, look: Look) {
  const girl = look.gender === "female";
  const cool = look.eyes === "cool";
  const sparkle = look.eyes === "sparkle";
  const x0 = side * 0.086;
  const w = (sparkle ? 0.046 : cool ? 0.045 : 0.042) - (girl ? 0 : 0.002);
  const h = (sparkle ? 0.045 : cool ? 0.028 : 0.041) - (girl ? 0 : 0.0038);
  const lift = cool ? 0.007 : 0.002;
  const point = (u: number, v: number, bias = 0): Point => {
    const x = x0 + w * u;
    const dy = h * v + lift * side * u;
    const z =
      depth(x, eyeY + dy) + 0.002 + 0.014 * Math.max(0, 1 - u * u - v * v);
    return [x, dy, z + bias];
  };
  if (look.eyes === "smile") {
    const p = (u: number, v: number): Point => {
      const x = x0 + 0.044 * u,
        y = 0.041 * v;
      return [x, y, depth(x, eyeY + y) + 0.001];
    };
    m.sweep(
      eyes,
      ink,
      [p(-1, -0.39), p(-0.59, 0.54), p(0.58, 0.54), p(1, -0.39)],
      0.009,
      0.006,
    );
    if (m.detail)
      m.sweep(
        eyes,
        look.eyeColor,
        [p(-0.72, -0.29), p(-0.4, 0.14), p(0.44, 0.14), p(0.72, -0.29)],
        0.003,
        0.004,
      );
    return;
  }
  const brown = new Color(look.eyeColor);
  const shadow = new Color("#211429");
  const pupil = new Color("#110d21");
  const limbal = brown.clone().lerp(shadow, 0.82).multiplyScalar(0.4);
  const light = brown
    .clone()
    .lerp(new Color("#ffdf90"), 0.11)
    .multiplyScalar(1.48);
  // A single domed cornea carries the iris, dark limbal ring, sclera and
  // pigment spokes. The rim is flush to the curved cheek, even in profile.
  m.shell(
    eyes,
    { color: "#fffbf6", finish: "cornea" },
    m.detail ? 64 : 16,
    m.detail ? 32 : 9,
    (a, r, c) => {
      const u = Math.sin(a) * r,
        v = Math.cos(a) * r;
      const px = (u + side * 0.064) / 0.811,
        py = (v - 0.018) / 1.02;
      const radius = Math.sqrt(px * px + py * py);
      const fiber = m.detail
        ? 0.07 * Math.sin(19 * a + 3 * radius) +
          0.053 * Math.cos(12 * a - 7 * radius)
        : 0;
      c.copy(brown)
        .lerp(light, clamp(0.25 - 0.74 * v))
        .multiplyScalar(0.92 + fiber);
      c.lerp(shadow, clamp(0.15 + 0.98 * v));
      c.lerp(pupil, clamp((0.62 - radius) * (m.detail ? 24 : 8)));
      c.lerp(limbal, clamp((radius - 0.83) * 12));
      if (radius > 0.973) {
        const sclera = clamp((radius - 0.973) * 17);
        const value = (0.88 - 0.24 * v) * (1 - clamp((r - 0.9) * 4));
        c.r += (value - c.r) * sclera;
        c.g += (value * 0.92 - c.g) * sclera;
        c.b += (value * 0.92 - c.b) * sclera;
      }
      c.lerp(shadow, clamp((r - 0.93 + 0.055 * v) * 16));
      return point(u, v);
    },
  );
  // A soft upper eyelid casts a shadow across the iris. Outer corner flares
  // are asymmetric so the profile reads from either side.
  const lid = (u: number, v: number, bias = 0.0008) => point(side * u, v, bias);
  m.sweep(
    eyes,
    ink,
    [lid(-1, -0.07), lid(-1.02, 1.28), lid(0.75, 1.41), lid(1.02, 0.11)],
    girl ? 0.0065 : 0.005,
    0.005,
  );
  if (girl) {
    m.sweep(
      eyes,
      ink,
      [lid(0.5, 0.81), lid(0.79, 0.69), lid(1.12, 0.62), lid(1.27, 0.91)],
      0.005,
      0.004,
    );
    if (m.detail)
      m.sweep(
        eyes,
        ink,
        [lid(0.78, 0.56), lid(0.91, 0.54), lid(1.08, 0.38), lid(1.27, 0.56)],
        0.0035,
        0.003,
      );
  }
  const shine = (u: number, v: number, rx: number, ry: number) => {
    m.ellipsoid(
      eyes,
      glint,
      point(u, v, 0.0005),
      [rx, ry, 0.0025],
      [0.04 + v * 0.44, 0.26 * side + 0.39 * u, 0.22],
    );
  };
  if (sparkle) {
    const star = m.group(eyes, point(-0.14, 0.18, 0.0018), [
      0.12,
      0.25 * side,
      -0.12,
    ]);
    m.loft(star, glint, [
      [-0.024, 0.0002, 0.0002],
      [-0.006, 0.005, 0.002],
      [0, 0.018, 0.002],
      [0.006, 0.005, 0.002],
      [0.024, 0.0002, 0.0002],
    ]);
  } else {
    shine(-0.28, 0.35, 0.0083, 0.0098);
  }
  if (m.detail) {
    shine(0.29, -0.43, 0.0044, 0.0036);
    shine(0.03, 0.55, 0.002, 0.0021);
    const glow = "#" + light.lerp(new Color("#ffedbf"), 0.27).getHexString();
    m.sweep(
      eyes,
      { color: glow, finish: "light" },
      [
        point(-0.45, -0.59),
        point(-0.27, -0.81, 0.002),
        point(-0.08, -0.88, 0.002),
        point(0.12, -0.77),
      ],
      0.0017,
      0.0011,
    );
  }
}

export function sculptPortrait(
  m: Model,
  head: Group,
  id: string,
  equipped: EquippedCosmetics,
) {
  const eyes = new Group();
  eyes.position.y = eyeY;
  head.add(eyes);
  if (id === "char-robot") {
    robot(m, head, eyes, equipped);
    return { eyes, mouth: null, skin: "#e1f0ff" };
  }
  const look = resolveAvatarAppearance(equipped);
  face(m, head, look);
  for (const side of sides) {
    brow(m, head, side, look);
    sculptEye(m, eyes, side, look);
  }
  // Only the close-up model needs a separate joint for the smile.
  const mouth = m.detail ? new Group() : null;
  if (mouth) {
    mouth.position.set(0, 0.096, depth(0, 0.096));
    head.add(mouth);
    smile(m, m.group(mouth, [0, -mouth.position.y, -mouth.position.z]));
  } else {
    smile(m, head);
  }
  hairStyle(m, head, look, equipped.hat);
  return { eyes, mouth, skin: look.skin };
}
