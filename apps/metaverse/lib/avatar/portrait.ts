import { Color, Group } from "three";
import {
  resolveAvatarAppearance,
  type EquippedCosmetics,
} from "@repo/utils/metaverse";
import type { Model, Point } from "./model";
import { hairStyle } from "./hair";
import { robot } from "./robot";
import { EYE_HEIGHT as eyeY } from "./proportions";

type Look = ReturnType<typeof resolveAvatarAppearance>;
const glint = { color: "#fffefa", finish: "light" } as const;
const ink = "#301c1b";
const smileY = 0.084;
const centerY = 0.206;
const radiusY = 0.197;
const exponent = 2.32;
const sides = [-1, 1];
const smooth = (x: number) => Math.exp(-x * x);
const clamp = (v: number) => Math.max(0, Math.min(v, 1));

// Local coordinates keep the crown fitted to the hair. The lower radius
// sets chin height, power rounds the corners and taper narrows the jaw.
const profiles = {
  classic: { power: 3.17, taper: 0.14, width: 0.99, lower: 0.198 },
  round: { power: 3.14, taper: 0.023, width: 1.05, lower: 0.17 },
  heart: { power: 2.21, taper: 0.467, width: 1.042, lower: 0.204 },
  square: { power: 4.91, taper: 0.026, width: 1.018, lower: 0.202 },
  long: { power: 2.71, taper: 0.121, width: 0.89, lower: 0.22 },
} satisfies Record<Look["face"], Record<"power" | "taper" | "width" | "lower", number>>;

function width(y: number, look: Look) {
  const profile = profiles[look.face];
  const male = look.gender === "male";
  const blend = clamp((0.28 - y) / 0.09);
  const scale = 1 + (profile.width - 1 + (male ? 0.019 : 0)) * blend * blend * (3 - 2 * blend);
  const taper = profile.taper * (male ? 0.84 : 1);
  return 0.211 * scale * (1 - taper * clamp((0.18 - y) / 0.177) ** 1.6);
}

function crossSection(u: number, look: Look) {
  const power = profiles[look.face].power + (look.gender === "male" ? 0.24 : 0);
  return Math.max(0, 1 - Math.abs(u) ** (u < 0 ? power : exponent));
}

function sculpt(x: number, y: number) {
  const ax = Math.abs(x);
  // A shallow bridge keeps the silhouette round in profile and leaves the
  // front plane uninterrupted between the eyes and the little smile.
  const bridge = 0.002 * smooth(x / 0.032) * smooth((y - 0.12) / 0.029);
  const cheek = 0.006 * smooth((ax - 0.111) / 0.069) * smooth((y - 0.091) / 0.054);
  return bridge + cheek;
}

function depth(x: number, y: number, look: Look) {
  const u = (y - centerY) / (y < centerY ? profiles[look.face].lower : radiusY);
  const radius = crossSection(u, look) - Math.abs(x / width(y, look)) ** exponent;
  return 0.195 * Math.max(0, radius) ** (1 / exponent) + sculpt(x, y);
}

// Project a bevelled four-point star onto the same curved skin as the smile.
// A rigid flat badge would float on narrow faces and sink on broad cheeks.
function cheekStar(m: Model, head: Group, s: number, look: Look) {
  const radius = 0.022;
  const shine = new Color("#fff9bc");
  m.shell(head, { color: "#ffb72f", finish: "metal" }, m.detail ? 40 : 16, m.detail ? 5 : 2, (a, r, c) => {
    const u = Math.sin(a), v = Math.cos(a);
    const scale = radius * r / (1 + 3 * Math.abs(u * v));
    const x = s * 0.127 + u * scale;
    const y = 0.093 + v * scale;
    c.lerp(shine, clamp(0.9 - r + 0.48 * v - 0.3 * u));
    return [x, y, depth(x, y, look) + 0.002 + 0.007 * (1 - r * r)];
  });
}

function face(m: Model, head: Group, look: Look, stars: boolean) {
  const skin = { color: look.skin, finish: "skin" } as const;
  const rose = new Color(look.skin).multiply(new Color("#ff5157"));
  // Match the soft contact shadow to the lower edge of the bangs.
  const bangs = look.hair === "bob" || look.hair === "sleek" || look.hair === "curls";
  const fringeHeight = bangs ? 0.22 : look.hair === "crop" ? 0.241 : 0.248;
  // Concentrate vertices around the cheeks and smile on the visible half.
  m.shell(head, skin, m.detail ? 96 : 32, m.detail ? 54 : 20, (a, t, c) => {
    const theta = a - 0.48 * Math.sin(a);
    const u = Math.cos(Math.PI * (1 - t));
    const y = centerY + (u < 0 ? profiles[look.face].lower : radiusY) * u;
    const r = crossSection(u, look) ** (1 / exponent);
    const sx = Math.sin(theta),
      cz = Math.cos(theta);
    const rr =
      r /
      (Math.abs(sx) ** exponent + Math.abs(cz) ** exponent) ** (1 / exponent);
    const x = width(y, look) * rr * sx;
    let z = 0.195 * rr * cz;
    if (z > 0) {
      z += sculpt(x, y);
      const ax = Math.abs(x);
      const cheeks = smooth((ax - 0.129) / 0.049) * smooth((y - 0.092) / 0.042);
      const blush = look.gender === "male" ? 0.46 : 0.55;
      c.lerp(rose, blush * cheeks);
      const fringe = fringeHeight - (bangs ? 0.012 : 0.024) * (ax / 0.168) ** 2;
      const shade =
        0.31 * clamp((y - fringe + 0.034) * 18) +
        0.13 * clamp((ax - 0.149) * 14);
      c.multiplyScalar(1 - shade);
    }
    c.lerp(rose, 0.1 * clamp((0.097 - y) * 10));
    return [x, y, z];
  });

  for (const s of sides) {
    if (!["bob", "waves", "sleek"].includes(look.hair)) {
      const pinna = m.group(head, [s * width(0.124, look), 0.123, 0.047]);
      m.ellipsoid(pinna, skin, [0, 0, 0], [0.046, 0.049, 0.036], undefined, 1, (c, x, y, z) => {
        const inner = smooth((x + s * 0.014) / 0.034) * smooth(y / 0.039);
        c.lerp(rose, 0.12 + 0.32 * inner * clamp(z / 0.028));
      });
    }
    if (stars) cheekStar(m, head, s, look);
  }
}

function smile(m: Model, head: Group, look: Look) {
  const points: Point[] = [];
  const radius = m.detail ? 0.0038 : 0.0055;
  for (let i = -4; i <= 4; i++) {
    const u = i / 4;
    const x = u * 0.032;
    const y = smileY + 0.017 * u * u;
    const point: Point = [x, y, depth(x, y, look) + 0.001];
    points.push(point);
    if (m.detail && Math.abs(i) === 4) {
      m.ellipsoid(head, ink, point, [radius, radius, radius]);
    }
  }
  m.tube(head, ink, points, radius);
}

// Half-width, lid heights, outer corner lift and taper define the silhouette.
// Open eyes share the same domed surface for the pigment, pupils and highlights.
const eyeShapes = {
  round:   { width: 0.021, upper: 0.034, lower: 0.034, lift: 0, taper: 0 },
  sparkle: { width: 0.028, upper: 0.036, lower: 0.036, lift: 0.001, taper: 0.08 },
  cool:    { width: 0.029, upper: 0.008, lower: 0.022, lift: 0.009, taper: 0.18 },
  heart:   { width: 0.029, upper: 0.035, lower: 0.035, lift: 0, taper: 0 },
  puppy:   { width: 0.028, upper: 0.032, lower: 0.036, lift: -0.009, taper: 0.14 },
  cat:     { width: 0.033, upper: 0.023, lower: 0.021, lift: 0.013, taper: 0.42 },
  sleepy:  { width: 0.03, upper: 0.002, lower: 0.016, lift: -0.003, taper: 0.08 },
};

function sculptEye(m: Model, eyes: Group, side: number, look: Look) {
  const girl = look.gender === "female";
  const shape = look.eyes;
  const x0 = side * (look.face === "long" ? 0.082 : 0.091);
  if (shape === "smile") {
    const p = (u: number, v: number): Point => {
      const x = x0 + 0.031 * u,
        y = 0.025 * v;
      return [x, y, depth(x, eyeY + y, look) + 0.003];
    };
    m.sweep(
      eyes,
      look.eyeColor,
      [p(-1, -0.35), p(-0.59, 0.69), p(0.58, 0.69), p(1, -0.35)],
      girl ? 0.006 : 0.005,
      0.005,
    );
    return;
  }
  const cool = shape === "cool";
  const puppy = shape === "puppy";
  const cat = shape === "cat";
  const sleepy = shape === "sleepy";
  const profile = eyeShapes[shape];
  const width = profile.width * (m.detail ? 1 : 1.13);
  const upper = profile.upper;
  const lower = profile.lower;
  const bulge = sleepy ? 0.003 : 0.005;
  const point = (u: number, v: number, bias = 0): Point => {
    const x = x0 + width * u;
    const h = v > 0 ? upper : lower;
    const dy = h * v * (1 - profile.taper * u * u) + profile.lift * side * u;
    const z = depth(x, eyeY + dy, look) + 0.002 + bulge * Math.max(0, 1 - u * u - v * v);
    return [x, dy, z + bias];
  };
  const iris = new Color(look.eyeColor);
  const shadow = new Color("#222021");
  const pupil = new Color("#170f13");
  // Tint the lower edge of a single dark oval, even at map detail.
  m.shell(
    eyes,
    { color: look.eyeColor, finish: "cornea" },
    m.detail ? 36 : 14,
    m.detail ? 12 : 5,
    (a, r, c) => {
      const u = Math.sin(a) * r, v = Math.cos(a) * r;
      // A narrow crescent of reflected light along the lower iris keeps the
      // pupil soft and dark without adding a second white catchlight.
      const crescent = Math.max(0, 1 - Math.abs(r - 0.69) * 4) * Math.max(0, -v);
      const tint = clamp(0.23 - 0.43 * v + 0.53 * crescent);
      c.copy(shadow).lerp(iris, tint);
      if (!sleepy && !cool) c.multiplyScalar(1 + 0.62 * crescent);
      if (cat) c.lerp(pupil, clamp((0.4 - Math.abs(u)) * 5));
      c.lerp(shadow, clamp((r - 0.82) * 4.5));
      return point(u, v);
    },
  );
  if (girl || cat) {
    const tip = cat ? 1.55 : 1.17;
    m.sweep(
      eyes,
      ink,
      [
        point(side * 0.48, 0.7),
        point(side * 0.77, 0.56, 0.001),
        point(side * 1.06, 0.71, 0.002),
        point(side * tip, sleepy ? 3 : 1.01, 0.001),
      ],
      cat ? 0.0053 : 0.0043,
      0.004,
    );
  }
  const shine = (u: number, v: number, rx: number, ry: number) => {
    m.ellipsoid(
      eyes,
      glint,
      point(u, v, 0.001),
      [rx, ry, 0.0025],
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
    shine(-0.28, 0.3, 0.0072, 0.008);
    shine(0.27, -0.32, 0.0048, 0.0045);
  } else {
    shine(-0.29, 0.53, 0.0053, 0.0055);
  }
}

export function sculptPortrait(
  m: Model,
  head: Group,
  id: string,
  equipped: EquippedCosmetics,
) {
  const eyes = new Group();
  eyes.position.y = id === "char-robot" ? 0.177 : eyeY;
  head.add(eyes);
  if (id === "char-robot") {
    robot(m, head, eyes, equipped);
    return { eyes, mouth: null, skin: "#e1f0ff" };
  }
  const look = resolveAvatarAppearance(equipped);
  face(m, head, look, equipped.eyewear === "eye-blush-star");
  for (const side of sides) {
    sculptEye(m, eyes, side, look);
  }
  // Only the close-up model needs a separate joint for the smile.
  const mouth = m.detail ? new Group() : null;
  if (mouth) {
    mouth.position.set(0, smileY, depth(0, smileY, look));
    head.add(mouth);
    smile(m, m.group(mouth, [0, -mouth.position.y, -mouth.position.z]), look);
  } else {
    smile(m, head, look);
  }
  hairStyle(m, head, look, equipped.hat);
  return { eyes, mouth, skin: look.skin };
}
