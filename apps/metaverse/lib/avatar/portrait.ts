import { Color, Group } from "three";
import {
  resolveAvatarAppearance,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import type { Model, Point } from "./model";
import { hairStyle } from "./hair";
import { robot } from "./robot";

// Keep the features on the actual skin surface. Heights are relative to the
// common crown so every hairstyle, face shape and headpiece stays compatible.
const ages = {
  child:  { jaw: -0.015, power: 0.18, cheek: 0.011, eyeY: 0.159, lid: 1.16, span: 1.10, nose: 0.60, lip: 0.093, smile: 0.017, blush: 1.38 },
  teen:   { jaw: -0.006, power: 0, cheek: 0.006, eyeY: 0.173, lid: 1, span: 1, nose: 0.87, lip: 0.093, smile: 0.014, blush: 1.05 },
  young:  { jaw: 0.01, power: -0.09, cheek: 0.002, eyeY: 0.18, lid: 0.83, span: 0.96, nose: 1.22, lip: 0.085, smile: 0.012, blush: 0.76 },
  mature: { jaw: 0.023, power: 0.12, cheek: 0.001, eyeY: 0.184, lid: 0.66, span: 0.94, nose: 1.6, lip: 0.075, smile: 0.01, blush: 0.47 },
};
type Look = ReturnType<typeof resolveAvatarAppearance> & {
  traits: (typeof ages)[keyof typeof ages];
  lower: number;
};
const glint = { color: "#fffefa", finish: "light" } as const;
const ink = "#24142b";
const centerY = 0.206;
const radiusY = 0.197;
const exponent = 2.32;
const sides = [-1, 1];
const smooth = (x: number) => Math.exp(-x * x);
const clamp = (v: number) => Math.max(0, Math.min(v, 1));

// All cuts share one crown for hair and hats. The jaw has its own vertical
// radius and curvature. Project every feature onto the same surface.
const profiles = {
  classic: { power: 2.32, taper: 0.16, width: 1, lower: 0.197 },
  round: { power: 2.65, taper: 0.04, width: 1.055, lower: 0.18 },
  heart: { power: 2.05, taper: 0.42, width: 1.01, lower: 0.202 },
  square: { power: 3.38, taper: 0.035, width: 1.01, lower: 0.198 },
  long: { power: 2.25, taper: 0.13, width: 0.89, lower: 0.216 },
} satisfies Record<Look["face"], Record<"power" | "taper" | "width" | "lower", number>>;

function width(y: number, look: Look) {
  const profile = profiles[look.face];
  const male = look.gender === "male";
  const blend = clamp((0.28 - y) / 0.09);
  const scale = 1 + (profile.width - 1 + (male ? 0.019 : 0)) * blend * blend * (3 - 2 * blend);
  const taper = profile.taper * (male ? 0.65 : 1);
  const cheek = look.traits.cheek * smooth((y - 0.123) / 0.064);
  const plane = look.age === "mature"
    ? 0.005 * smooth((y - 0.134) / 0.032) + (male ? 0.011 : -0.006) * smooth((y - 0.052) / 0.043)
    : 0;
  return 0.221 * scale * (1 - taper * clamp((0.18 - y) / look.lower) ** 1.6) + cheek + plane;
}

function crossSection(u: number, look: Look) {
  const power = profiles[look.face].power + look.traits.power + (look.gender === "male" ? 0.32 : 0);
  return Math.max(0, 1 - Math.abs(u) ** (u < 0 ? power : exponent));
}

function sculpt(x: number, y: number, look: Look) {
  const { nose, cheek, eyeY, lip } = look.traits;
  const ax = Math.abs(x);
  const tip = 0.137 - (nose - 1) * 0.016;
  const bridge = nose * smooth(x / (0.013 + nose * 0.004)) *
    (0.0095 * smooth((y - tip) / 0.012) + 0.005 * smooth((y - tip - 0.014) / (0.02 + nose * 0.014)));
  const cheeks = (0.004 + cheek) * smooth((ax - 0.11) / 0.058) * smooth((y - 0.115) / 0.042);
  const orbit = (0.002 + nose * 0.003) * smooth((ax - 0.085) / 0.043) * smooth((y - eyeY) / 0.041);
  const chin = 0.004 * nose * smooth(x / 0.057) * smooth((y - lip + 0.043) / 0.023);
  return bridge + cheeks + chin - orbit;
}

function depth(x: number, y: number, look: Look) {
  const u = (y - centerY) / (y < centerY ? look.lower : radiusY);
  const radius = crossSection(u, look) - Math.abs(x / width(y, look)) ** exponent;
  return 0.195 * Math.max(0, radius) ** (1 / exponent) + sculpt(x, y, look);
}

function face(m: Model, head: Group, look: Look) {
  const { lip, eyeY } = look.traits;
  const skin = { color: look.skin, finish: "skin" } as const;
  const rose = new Color(look.skin).multiply(new Color("#ff7168"));
  const ear = "#" + new Color(look.skin).lerp(rose, 0.52).getHexString();
  // Densify the front around the nose and lips without increasing the hidden half.
  m.shell(head, skin, m.detail ? 128 : 32, m.detail ? 68 : 18, (a, t, c) => {
    const theta = a - 0.48 * Math.sin(a);
    const u = Math.cos(Math.PI * (1 - t));
    const y = centerY + (u < 0 ? look.lower : radiusY) * u;
    const r = crossSection(u, look) ** (1 / exponent);
    const sx = Math.sin(theta),
      cz = Math.cos(theta);
    const rr =
      r /
      (Math.abs(sx) ** exponent + Math.abs(cz) ** exponent) ** (1 / exponent);
    const x = width(y, look) * rr * sx;
    let z = 0.195 * rr * cz;
    if (z > 0) {
      z += sculpt(x, y, look);
      const ax = Math.abs(x);
      const cheeks = smooth((ax - 0.12) / 0.051) * smooth((y - 0.119) / 0.029);
      const sockets = smooth((ax - 0.085) / 0.059) * smooth((y - eyeY - 0.009) / 0.049);
      const nose = smooth(x / 0.022) * smooth((y - 0.135) / 0.015);
      const lips = smooth(x / 0.036) * smooth((y - lip + 0.005) / 0.015);
      const blush = (look.gender === "male" ? 0.29 : 0.56) * look.traits.blush;
      c.lerp(rose, blush * cheeks + 0.21 * sockets + 0.24 * nose + 0.27 * lips);
      const bangs =
        look.hair === "bob" || look.hair === "sleek" || look.hair === "curls";
      const fringe = (bangs ? 0.248 : 0.289) - 0.044 * (ax / 0.168) ** 2;
      const shade =
        0.42 * clamp((y - fringe + 0.034) * 18) +
        0.19 * clamp((ax - 0.139) * 14);
      c.multiplyScalar(1 - 0.27 * sockets - shade - 0.13 * lips);
      if (look.age === "mature") {
        // A defined cheek plane and a soft shadow along the jaw.
        const chin = clamp((0.102 - y) * 14 + 0.3 * smooth((ax - 0.17) / 0.04));
        const light = smooth((ax - 0.105) / 0.058) * smooth((y - 0.121) / 0.018);
        c.multiplyScalar(1 + light * 0.09 - chin * (look.gender === "male" ? 0.26 : 0.1));
      }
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
        [s * (width(0.155, look) - 0.01), 0.155, 0.021],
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
    // A softly sculpted lower lid catches the rim light on mature portraits.
    if (look.age === "mature" && look.eyes !== "smile") {
      const shadow = "#" + new Color(look.skin).multiplyScalar(0.57).getHexString();
      const point = (x: number, y: number): Point => [s * x, y, depth(x, y, look) + 0.0012];
      m.sweep(head, { color: shadow, finish: "skin" }, [
        point(0.082, 0.146), point(0.11, 0.138), point(0.127, 0.155), point(0.139, 0.17),
      ], 0.002, 0.002);
    }
    if (m.detail && look.age !== "mature") {
      const tint =
        "#" +
        new Color(look.skin).lerp(new Color("#ffeac6"), 0.35).getHexString();
      for (let i = 0; i < 2; i++) {
        const x = s * (0.126 + 0.009 * i),
          y = (look.age === "child" ? 0.093 : 0.121) + 0.003 * i;
        m.ellipsoid(
          head,
          { color: tint, finish: "skin" },
          [x, y, depth(x, y, look)],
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
    const y = 0.14 - (look.traits.nose - 1) * 0.016;
    m.ellipsoid(
      head,
      { color: tip, finish: "skin" },
      [-0.002, y, depth(-0.002, y, look)],
      [0.0041, 0.0019, 0.001],
    );
  }
}

// Radial strokes follow the face instead of sitting on a flat decal. A smooth
// taper rolls sharp corners back into the skin at the ends of the smile.
function smile(m: Model, head: Group, look: Look) {
  const male = look.gender === "male";
  const mature = look.age === "mature";
  const line = look.traits.lip;
  const lip = new Color("#e56870");
  const top = new Color("#46132e");
  m.shell(head, "#78203a", m.detail ? 48 : 16, m.detail ? 10 : 3, (a, r, c) => {
    const u = r * Math.sin(a),
      v = r * Math.cos(a);
    const x = ((male ? 0.041 : 0.035) + (mature ? 0.009 : 0)) * u;
    const lift = look.traits.smile * u * u + (mature ? 0.0035 * u : 0);
    const y = line + lift + v * (male ? 0.007 : 0.01) * (1 - 0.28 * u * u);
    c.lerp(top, clamp(0.48 + v)).lerp(
      lip,
      clamp((-v - 0.25) * 5) * clamp((0.94 - r) * 5),
    );
    return [x, y, depth(x, y, look) + 0.0015 + 0.002 * (1 - r * r)];
  });
  if (m.detail && !male) {
    const bottom =
      "#" +
      new Color("#ff9895").lerp(new Color("#fff4ce"), 0.25).getHexString();
    m.ellipsoid(
      head,
      bottom,
      [0, line - 0.014, depth(0, line - 0.014, look) + 0.0003],
      [0.009, 0.0013, 0.0016],
      [0.35, 0, 0],
    );
  }
}

function brow(m: Model, head: Group, s: number, look: Look) {
  const girl = look.gender === "female";
  const slant = look.eyes === "cool" || look.eyes === "cat";
  const soft = look.eyes === "puppy" || look.eyes === "smile";
  const mature = look.age === "mature";
  const y = (mature ? 0.006 : 0) + look.traits.eyeY + (girl ? 0.058 : 0.05) * look.traits.lid - (look.eyes === "sleepy" ? 0.009 : 0);
  const arch = (girl ? 0.019 : 0.009) + (mature ? 0.008 : 0);
  const c = new Color(look.hairColor).lerp(new Color(ink), 0.48);
  c.multiplyScalar(0.61);
  const point = (x: number, height: number): Point => [
    s * x,
    height,
    depth(x, height, look) + 0.002,
  ];
  m.sweep(
    head,
    "#" + c.getHexString(),
    [
      point(girl ? 0.051 : 0.043, y + (slant ? -0.015 : soft ? 0.009 : 0)),
      point(0.063, y + (slant ? 0 : arch)),
      point(mature ? 0.112 : 0.099, y + arch + (slant ? 0.005 : 0)),
      point(mature ? 0.143 : girl ? 0.123 : 0.127, y + (soft ? -0.013 : slant ? 0.005 : -0.004)),
    ],
    (girl ? 0.0049 : 0.0093) * (mature ? 1.4 : look.age === "child" ? 0.82 : 1),
    0.004,
  );
}

// Half-width, lid heights, outer corner lift and taper define the silhouette.
// Open eyes share the same domed surface for the pigment, pupils and highlights.
const eyeShapes = {
  round:   { width: 0.042, upper: 0.043, lower: 0.042, lift: 0.002, taper: 0 },
  sparkle: { width: 0.046, upper: 0.046, lower: 0.045, lift: 0.004, taper: 0.08 },
  cool:    { width: 0.047, upper: 0.013, lower: 0.032, lift: 0.011, taper: 0.18 },
  heart:   { width: 0.045, upper: 0.044, lower: 0.044, lift: 0.001, taper: 0 },
  puppy:   { width: 0.047, upper: 0.042, lower: 0.044, lift: -0.013, taper: 0.17 },
  cat:     { width: 0.049, upper: 0.032, lower: 0.03, lift: 0.016, taper: 0.45 },
  sleepy:  { width: 0.044, upper: 0.003, lower: 0.026, lift: -0.003, taper: 0.08 },
};

function sculptEye(m: Model, eyes: Group, side: number, look: Look) {
  const girl = look.gender === "female";
  const { eyeY, span, lid: opening } = look.traits;
  const shape = look.eyes;
  const x0 = side * (girl ? 0.086 : 0.084);
  if (shape === "smile") {
    const p = (u: number, v: number): Point => {
      const x = x0 + 0.044 * u * span,
        y = (girl ? 0.044 : 0.032) * v * opening;
      return [x, y, depth(x, eyeY + y, look) + 0.003];
    };
    m.sweep(
      eyes,
      ink,
      [p(-1, -0.35), p(-0.59, 0.69), p(0.58, 0.69), p(1, -0.35)],
      girl ? 0.009 : 0.007,
      0.006,
    );
    m.sweep(
      eyes,
      look.eyeColor,
      [p(-0.78, -0.33), p(-0.4, 0.19), p(0.44, 0.19), p(0.78, -0.33)],
      0.0038,
      0.004,
    );
    return;
  }
  const cool = shape === "cool";
  const puppy = shape === "puppy";
  const cat = shape === "cat";
  const sleepy = shape === "sleepy";
  const profile = eyeShapes[shape];
  const width = (profile.width - (girl ? 0 : 0.002)) * span;
  const upper = profile.upper * opening * (girl ? 1 : 0.77);
  const lower = profile.lower * opening * (girl ? 1 : 0.9);
  const bulge = sleepy ? 0.006 : cool ? 0.009 : 0.014;
  const point = (u: number, v: number, bias = 0): Point => {
    const x = x0 + width * u;
    const h = v > 0 ? upper : lower;
    const taper = profile.taper + (look.age === "mature" ? 0.09 : 0);
    const dy = h * v * (1 - taper * u * u) + (profile.lift + (look.age === "mature" ? 0.003 : 0)) * side * u;
    const z = depth(x, eyeY + dy, look) + 0.002 + bulge * Math.max(0, 1 - u * u - v * v);
    return [x, dy, z + bias];
  };
  const iris = new Color(look.eyeColor);
  const shadow = new Color("#211429");
  const pupil = new Color("#110d21");
  const limbal = iris.clone().lerp(shadow, 0.82).multiplyScalar(0.4);
  const light = iris
    .clone()
    .lerp(new Color("#ffdf90"), 0.11)
    .multiplyScalar(1.48);
  const irisWidth = (puppy ? 0.9 : cat ? 0.62 : cool || sleepy ? 0.68 : 0.81) * Math.sqrt(opening);
  m.shell(
    eyes,
    { color: "#fffbf6", finish: "cornea" },
    m.detail ? 64 : 16,
    m.detail ? 32 : 9,
    (a, r, c) => {
      const u = Math.sin(a) * r,
        v = Math.cos(a) * r;
      // A lowered upper lid crops the pupil rather than squashing it.
      const px = (u + side * 0.064) / irisWidth;
      const py = (v - 0.018) * (v > 0 ? Math.min(1, upper / lower) : 1);
      const radius = Math.sqrt(px * px + py * py);
      const pupilRadius = cat ? Math.sqrt(5.5 * px * px + 0.65 * py * py) : radius;
      const fiber = m.detail
        ? 0.07 * Math.sin(19 * a + 3 * radius) +
          0.053 * Math.cos(12 * a - 7 * radius)
        : 0;
      c.copy(iris)
        .lerp(light, clamp(0.25 - 0.74 * py))
        .multiplyScalar(0.92 + fiber);
      c.lerp(shadow, clamp(0.15 + 0.98 * v));
      c.lerp(pupil, clamp(((puppy ? 0.72 : 0.58) - pupilRadius) * (m.detail ? 24 : 8)));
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
  const lid = (u: number, v: number, bias = 0.0008) => point(side * u, v, bias);
  const handle = 1 - profile.taper;
  const arch = 1.33 / (1 - profile.taper * handle * handle);
  m.sweep(
    eyes,
    ink,
    [
      lid(-1, -0.04),
      lid(-handle, arch, 0.005),
      lid(handle, arch, 0.005),
      lid(1.03, 0.04),
    ],
    girl ? 0.007 : 0.0048,
    0.005,
  );
  if (girl || cat) {
    const flick = cat ? 1.38 : 1.28;
    const tip = sleepy ? 0.003 : 0.011;
    m.sweep(
      eyes,
      ink,
      [
        lid(0.54, 0.79),
        lid(0.83, 0.67),
        lid(1.06, 0.53),
        lid(flick, tip / upper + 0.67),
      ],
      girl ? 0.0057 : 0.0038,
      0.004,
    );
    if (girl && m.detail)
      m.sweep(
        eyes,
        ink,
        [lid(0.78, 0.56), lid(0.91, 0.54), lid(1.08, 0.38), lid(1.27, 0.56)],
        0.0037,
        0.003,
      );
  }
  const shine = (u: number, v: number, rx: number, ry: number) => {
    m.ellipsoid(
      eyes,
      glint,
      point(u, v, 0.001),
      [rx * span, ry * opening, 0.0025],
      [0.04 + v * 0.44, 0.26 * side + 0.39 * u, 0.22],
    );
  };
  if (shape === "heart" || shape === "sparkle") {
    const heart = shape === "heart";
    m.shell(
      eyes,
      heart ? { color: "#ff476c", finish: "light" } : glint,
      m.detail ? 48 : 20,
      m.detail ? 5 : 3,
      (a, r) => {
        const x = Math.sin(a), y = Math.cos(a);
        const star = 1 / (1 + 3 * Math.abs(x * y));
        const u = heart ? 0.61 * x ** 3 : 0.58 * x * star;
        const v = heart
          ? 0.038 * (13 * y - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5)
          : 0.74 * y * star;
        return point(-side * 0.06 + u * r, v * r, 0.0016);
      },
    );
    if (heart) shine(-0.33, 0.36, 0.0048, 0.0055);
  } else if (sleepy || cool) {
    shine(-0.25, -0.28, 0.0058, 0.0046);
  } else if (puppy) {
    shine(-0.28, 0.3, 0.011, 0.012);
    shine(0.27, -0.32, 0.0068, 0.0065);
  } else {
    shine(-0.28, 0.35, 0.0083, 0.0098);
  }
  if (m.detail) {
    if (!puppy) shine(0.29, -0.51, 0.0044, 0.0036);
    if (!sleepy && !cool) shine(0.03, 0.55, 0.002, 0.0021);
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
  eyes.position.y = 0.177;
  head.add(eyes);
  if (id === "char-robot") {
    robot(m, head, eyes, equipped);
    return { eyes, mouth: null, skin: "#e1f0ff" };
  }
  const style = resolveAvatarAppearance(equipped);
  const traits = ages[style.age];
  const look = { ...style, traits, lower: profiles[style.face].lower + traits.jaw };
  eyes.position.y = traits.eyeY;
  face(m, head, look);
  for (const side of sides) {
    brow(m, head, side, look);
    sculptEye(m, eyes, side, look);
  }
  // Only the close-up model needs a separate joint for the smile.
  const mouth = m.detail ? new Group() : null;
  if (mouth) {
    mouth.position.set(0, traits.lip, depth(0, traits.lip, look));
    head.add(mouth);
    smile(m, m.group(mouth, [0, -mouth.position.y, -mouth.position.z]), look);
  } else {
    smile(m, head, look);
  }
  hairStyle(m, head, look, equipped.hat);
  return { eyes, mouth, skin: look.skin };
}
