import type { Group } from "three";
import type { Proportions } from "./proportions";
import type { Model } from "./model";

const ivory = "#FFF6DF";
const gold = { color: "#FFBE50", finish: "metal" } as const;
const ink = "#202C43";
const cloth = (color: string) => ({ color, finish: "cloth" }) as const;
const skinPaint = (color: string) => ({ color, finish: "skin" }) as const;

type Cut = "varsity" | "blazer" | "hoodie" | "overalls" | "robot";
type Design =
  | "college"
  | "track"
  | "basketball"
  | "starlight"
  | "sling"
  | "bolt"
  | "daisy"
  | "trail"
  | "academy"
  | "rose"
  | "sailor"
  | "biker"
  | "robot";
type Outfit = [cut: Cut, jacket: string, trim: string, pants: string, design: Design];
const defaultOutfit: Outfit = ["varsity", "#71A592", "#467F6B", "#2A304A", "college"];
const outfits: Record<string, Outfit> = {
  "char-female-a": ["blazer", "#FA7374", "#C95257", "#282D49", "rose"],
  "char-female-b": defaultOutfit,
  "char-female-c": ["hoodie", "#7961DD", "#49329A", "#3C2B66", "starlight"],
  "char-female-d": ["varsity", "#FFAD23", "#862D37", "#355387", "basketball"],
  "char-female-e": ["overalls", "#EE8545", "#FFF1D7", "#D96D36", "daisy"],
  "char-female-f": ["blazer", "#35334A", "#BD9CFF", "#242035", "biker"],
  "char-male-a": ["blazer", "#2857A1", "#F34735", "#F1E4CC", "sailor"],
  "char-male-b": ["hoodie", "#0DB59C", "#135269", "#30466C", "sling"],
  "char-male-c": ["varsity", "#236AE0", "#163877", "#142D5E", "track"],
  "char-male-d": ["blazer", "#243451", "#5784B5", ink, "academy"],
  "char-male-e": ["overalls", "#278065", "#D8BB82", "#295A4A", "trail"],
  "char-male-f": ["hoodie", "#E8374A", "#352E45", "#30263D", "bolt"],
  "char-robot": ["robot", "#E4F4FF", "#5DF4CB", ink, "robot"],
};

export function getAvatarCostume(id: string): Outfit {
  return outfits[id] ?? defaultOutfit;
}

const yellow = "#FFDA56";
const lilac = "#C2ADFF";
const silver = { color: "#E4ECFA", finish: "metal" } as const;
const leather = "#703A2D";
const sides = [-1, 1] as const;

// Relief badges use a few rings instead of a separate mesh per petal or point.
// Face towards +Z. The same stamp can be placed on the back by turning its group.
function emblem(m: Model, panel: Group, motif: "star" | "flower", radius: number, color: string) {
  const petals = motif === "flower" ? 6 : 5;
  const divisions = motif === "flower" ? (m.detail ? 8 : 4) : 2;
  m.shell(panel, cloth(color), petals * divisions, 3, (angle, t, shade) => {
    const lobes = Math.cos(petals * angle);
    const r = radius * (motif === "flower" ? 0.84 + 0.16 * lobes : 0.73 + 0.27 * lobes);
    const scale = t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? 0.42 : 0.94;
    shade.multiplyScalar(1 - 0.25 * t ** 4);
    return [Math.sin(angle) * r * scale, Math.cos(angle) * r * scale, 0.006 - 0.011 * t ** 3];
  });
  if (motif === "flower") {
    m.ellipsoid(panel, yellow, [0, 0, 0.006], [radius * 0.37, radius * 0.37, 0.007]);
  }
}

function seven(m: Model, panel: Group, size: number) {
  const group = m.group(panel, [0, 0, 0]);
  group.scale.setScalar(size);
  m.ellipsoid(group, cloth(ivory), [0, 0.033, 0], [0.036, 0.01, 0.006], undefined, 0.42);
  m.ellipsoid(group, cloth(ivory), [0.006, -0.005, 0], [0.011, 0.043, 0.006], [0, 0, -0.48], 0.4);
}

// Cloth and piping follow the garment's curvature in front and behind.
function chevrons(m: Model, panel: Group, color: string, trim: string) {
  // A continuous piping strip avoids a gap where two uncapped tubes would meet.
  const stripe = (y: number, paint: string, radius: number) =>
    m.tube(
      panel,
      cloth(paint),
      [
        [-0.1, y + 0.062, 0.045],
        [-0.058, y + 0.038, 0.082],
        [-0.027, y + 0.017, 0.091],
        [0, y, 0.094],
        [0.027, y + 0.017, 0.091],
        [0.058, y + 0.038, 0.082],
        [0.1, y + 0.062, 0.045],
      ],
      radius,
    );
  stripe(0.071, color, 0.013);
  if (m.detail) stripe(0.047, trim, 0.004);
}
function rolledBand(
  m: Model,
  joint: Group,
  paint: string,
  height: number,
  width: number,
  depth: number,
  thickness: number,
) {
  // At map distance omit the two bevel rings, keeping the same silhouette.
  if (!m.detail) {
    m.loft(
      joint,
      cloth(paint),
      [
        [height - thickness, width, depth],
        [height + thickness, width, depth],
      ],
      0.78,
    );
    return;
  }
  m.loft(
    joint,
    cloth(paint),
    [
      [height - thickness, width - 0.004, depth - 0.003],
      [height - thickness * 0.63, width, depth],
      [height + thickness * 0.63, width, depth],
      [height + thickness, width - 0.004, depth - 0.003],
    ],
    0.78,
  );
}

// The varsity and cropped jackets open over a fitted tee. Build one rolled
// panel per side so the hem, placket and snaps follow the same curve.
function openJacket(m: Model, body: Group, outfit: Outfit) {
  const [, fabric, trim, pants, design] = outfit;
  const cropped = design === "rose";
  const hem = cropped ? 0.041 : -0.011;
  const outer = cloth(fabric);
  const tee = cloth(cropped ? "#FFF2E4" : "#FFFEFD");
  m.loft(body, tee, [
    [cropped ? 0.054 : 0.006, 0.092, 0.08],
    [cropped ? 0.064 : 0.012, 0.105, 0.085], [0.085, 0.097, 0.086],
    [0.135, 0.089, 0.078], [0.163, 0.055, 0.052],
  ], 0.82, (c, x, y) => {
    // The shirt sits in the shade of both plackets and the chin.
    c.multiplyScalar(1 - Math.max(0, Math.abs(x) - 0.008) * 4 - Math.max(0, y - 0.116) * 6);
  });
  if (m.detail) m.tube(body, cloth(cropped ? "#F4D3BC" : "#E1EBE7"), [
    [-0.038, 0.154, 0.065], [0, 0.14, 0.078], [0.038, 0.154, 0.065],
  ], 0.0036);
  if (cropped) {
    m.loft(body, cloth(pants), [
      [0.004, 0.106, 0.041], [0.024, 0.118, 0.071],
      [0.065, 0.107, 0.09], [0.072, 0.105, 0.088],
    ], 0.73);
    rolledBand(m, body, pants, 0.064, 0.111, 0.092, 0.009);
  } else {
    rolledBand(m, body, trim, 0.005, 0.121, 0.088, 0.016);
    if (m.detail) for (const y of [-0.001, 0.009]) rolledBand(m, body, ivory, y, 0.122, 0.089, 0.003);
  }

  for (const s of sides) {
    m.loft(body, outer, [
      [hem, 0.043, 0.086, s * 0.078],
      [hem + 0.006, 0.048, 0.09, s * 0.078],
      [hem + 0.027, 0.054, 0.098, s * 0.077],
      [0.111, 0.048, 0.094, s * 0.068],
      [0.132, 0.049, 0.086, s * 0.068],
      [0.152, 0.044, 0.075, s * 0.063],
      [0.169, 0.033, 0.057, s * 0.054],
    ], 0.58, (c, x, y) => {
      const armhole = Math.max(0, Math.abs(x) - 0.091);
      c.multiplyScalar(1 - armhole * 6 - Math.max(0, y - 0.119) * 4);
    });
    if (cropped) {
      m.ellipsoid(body, outer, [s * 0.054, 0.142, 0.084], [0.034, 0.019, 0.011],
        [-0.2, s * 0.25, -s * 0.32], 0.56);
      m.ellipsoid(body, outer, [s * 0.092, 0.087, 0.096], [0.024, 0.022, 0.006],
        [-0.02, s * 0.21, s * 0.03], 0.49);
      if (m.detail) {
        const pocket = m.group(body, [s * 0.092, 0.104, 0.101], [0, s * 0.21, s * 0.03]);
        m.ellipsoid(pocket, cloth(trim), [0, -0.005, 0], [0.022, 0.003, 0.003]);
        m.ellipsoid(pocket, cloth("#FF9290"), [0, 0, 0.002], [0.023, 0.007, 0.004], undefined, 0.54);
        m.ellipsoid(pocket, ivory, [0, -0.002, 0.006], [0.0038, 0.0038, 0.002]);
      }
    } else {
      if (s > 0) {
        const patch = m.group(body, [0.076, 0.109, 0.097], [0, 0.13, -0.13]);
        emblem(m, patch, "star", 0.022, ivory);
      }
      if (m.detail) {
        const welt = m.group(body, [s * 0.088, 0.048, 0.097], [0, s * 0.17, s * 0.64]);
        m.tube(welt, cloth(trim), [[0, -0.024, 0], [0, 0, 0], [0, 0.024, 0]], 0.005);
        m.tube(welt, cloth(ivory), [
          [s * 0.004, -0.024, 0.002], [s * 0.004, 0, 0.002], [s * 0.004, 0.024, 0.002],
        ], 0.003);
      }
      for (const offset of [0, 0.015]) {
        m.tube(body, cloth(ivory), [
          [s * (0.035 + offset), 0.134, 0.085], [s * (0.041 + offset), 0.151, 0.077],
          [s * (0.049 + offset), 0.165, 0.062], [s * (0.052 + offset), 0.168, 0.044],
        ], 0.0046);
      }
      // Curve the stripes around the hem. Thin piping needs fewer triangles
      // than two solid badges, even with the star visible at map distance.
      for (const y of [0, 0.011]) m.tube(body, cloth(ivory), [
        [s * 0.07, y, 0.097], [s * 0.103, y, 0.093], [s * 0.124, y, 0.081],
      ], 0.0035);
    }
    if (s > 0 || !cropped) {
      if (m.detail) m.tube(body, cloth(trim), [
        [s * 0.06, hem + 0.011, 0.091],
        [s * 0.05, 0.077, 0.095], [s * 0.043, 0.122, 0.09],
      ], 0.0018);
      for (const y of cropped ? [0.058, 0.089, 0.12] : [0.031, 0.074, 0.115]) {
        const x = (cropped ? 0.057 : 0.052) - y * 0.155;
        const z = y > 0.11 ? 0.089 : 0.095;
        m.ellipsoid(body, ivory, [s * x, y, z], [0.008, 0.008, 0.0045], [0, -s * 0.24, 0]);
      }
    }
  }
  // Join the panels with a continuous back yoke and turned neck seam.
  m.loft(body, outer, [
    [hem, 0.101, 0.032, 0, -0.051],
    [hem + 0.018, 0.114, 0.042, 0, -0.056],
    [0.12, 0.107, 0.042, 0, -0.055],
    [0.151, 0.086, 0.039, 0, -0.044],
    [0.167, 0.067, 0.027, 0, -0.042],
  ], 0.59);
  if (!cropped) m.tube(body, cloth(ivory), [
    [-0.089, 0.147, -0.061], [0, 0.147, -0.088], [0.089, 0.147, -0.061],
  ], 0.004);
}

function blazer(m: Model, body: Group, back: Group, outfit: Outfit) {
  const [, fabric, trim, , design] = outfit;
  const outer = cloth(fabric);
  if (design === "sailor") {
    // A wide fold-over white collar flows into the square sailor flap on the back.
    m.loft(
      back,
      cloth(ivory),
      [
        [0.047, 0.088, 0.01, 0, 0.085],
        [0.051, 0.094, 0.011, 0, 0.085],
        [0.1, 0.105, 0.014, 0, 0.081],
        [0.123, 0.107, 0.015, 0, 0.076],
        [0.15, 0.087, 0.018, 0, 0.061],
      ],
      0.43,
    );
    if (m.detail)
      for (const y of [0.059, 0.073]) {
        m.ellipsoid(back, outer, [0, y, 0.097], [0.087, 0.003, 0.002], undefined, 0.48);
      }
    for (const s of sides) {
      m.loft(
        body,
        cloth(ivory),
        [
          [0.063, 0.004, 0.005, 0.009 * s, 0.093],
          [0.11, 0.029, 0.016, 0.047 * s, 0.081],
          [0.14, 0.034, 0.02, 0.068 * s, 0.06],
          [0.154, 0.025, 0.02, 0.065 * s, 0.041],
        ],
        0.63,
      );
      if (m.detail)
        m.tube(
          body,
          outer,
          [
            [0.082 * s, 0.138, 0.081],
            [0.06 * s, 0.114, 0.095],
            [0.026 * s, 0.082, 0.098],
          ],
          0.004,
        );
    }
    for (const s of sides) {
      m.loft(body, cloth(trim), [
        [0.028, 0.014, 0.004, s * 0.018, 0.103],
        [0.071, 0.014, 0.008, s * 0.018, 0.106],
        [0.097, 0.01, 0.007, s * 0.006, 0.101],
      ], 0.59);
    }
    m.ellipsoid(body, cloth(trim), [0, 0.097, 0.117], [0.016, 0.015, 0.012], [0, 0, 0.78], 0.61);
    rolledBand(m, body, ivory, 0.003, 0.121, 0.087, 0.008);
    return;
  }
  if (design === "biker") {
    // Asymmetric moto zip with folded violet lining and a low belt buckle.
    m.loft(
      body,
      cloth(trim),
      [
        [0.064, 0.003, 0.003, 0.029, 0.095],
        [0.125, 0.068, 0.014, 0, 0.079],
        [0.155, 0.056, 0.012, 0, 0.063],
      ],
      0.72,
    );
    for (const s of sides) {
      m.loft(
        body,
        cloth("#59516F"),
        [
          [s > 0 ? 0.07 : 0.102, 0.004, 0.004, 0.035 * s, 0.098],
          [0.129, 0.026, 0.013, 0.066 * s, 0.078],
          [0.151, 0.016, 0.007, 0.063 * s, 0.056],
        ],
        0.5,
      );
      m.ellipsoid(body, silver, [0.062 * s, 0.119, 0.094], [0.007, 0.007, 0.005]);
      if (m.detail)
        m.ellipsoid(
          body,
          silver,
          [0.077 * s, 0.057, 0.082],
          [0.019, 0.003, 0.003],
          [0, 0.42 * s, 0.64 * s],
          0.6,
        );
    }
    m.tube(
      body,
      silver,
      [
        [-0.042, 0.013, 0.087],
        [0, 0.043, 0.095],
        [0.038, 0.075, 0.096],
        [0.064, 0.119, 0.094],
      ],
      0.006,
    );
    rolledBand(m, body, ink, 0.011, 0.122, 0.089, 0.016);
    m.ellipsoid(body, silver, [-0.03, 0.01, 0.091], [0.026, 0.014, 0.007], undefined, 0.46);
    m.ellipsoid(body, ink, [-0.03, 0.01, 0.097], [0.016, 0.007, 0.003], undefined, 0.5);
    chevrons(m, back, trim, "#59516F");
    return;
  }
  // Exposed shirt, folded lapels and two-piece tie.
  m.loft(
    body,
    cloth(ivory),
    [
      [0.051, 0.005, 0.006, 0, 0.093],
      [0.129, 0.045, 0.01, 0, 0.082],
      [0.154, 0.05, 0.01, 0, 0.066],
    ],
    0.66,
  );
  m.loft(
    body,
    cloth(trim),
    [
      [0.046, 0.002, 0.004, 0, 0.102],
      [0.066, 0.018, 0.006, 0, 0.102],
      [0.12, 0.009, 0.006, 0, 0.097],
    ],
    0.62,
  );
  m.ellipsoid(body, cloth(trim), [0, 0.129, 0.095], [0.016, 0.016, 0.011], [0, 0, 0.78], 0.56);
  if (m.detail) {
    m.ellipsoid(body, gold, [0, 0.083, 0.107], [0.017, 0.003, 0.002], undefined, 0.52);
    m.ellipsoid(body, outer, [0.079, 0.091, 0.078], [0.022, 0.005, 0.004], [0, 0.42, 0.08], 0.56);
  }
  for (const side of sides) {
    // Notched lapel with an inset shirt collar.
    m.loft(
      body,
      outer,
      [
        [0.035, 0.003, 0.004, side * 0.005, 0.094],
        [0.049, 0.011, 0.008, side * 0.015, 0.094],
        [0.111, 0.022, 0.01, side * 0.052, 0.084],
        [0.119, 0.012, 0.009, side * 0.049, 0.081],
        [0.126, 0.022, 0.01, side * 0.061, 0.073],
        [0.154, 0.014, 0.008, side * 0.057, 0.05],
      ],
      0.65,
    );
    if (m.detail) {
      m.loft(body, cloth(ivory), [
        [0.105, 0.002, 0.004, side * 0.025, 0.098],
        [0.137, 0.018, 0.008, side * 0.027, 0.086],
        [0.154, 0.012, 0.005, side * 0.034, 0.067],
      ]);
    }
  }

  for (const side of sides) {
    for (const y of [0.018, 0.055])
      m.ellipsoid(body, gold, [side * 0.041, y, y > 0.03 ? 0.091 : 0.086], [0.01, 0.01, 0.006]);
    if (m.detail) m.ellipsoid(back, gold, [side * 0.052, 0.04, 0.096], [0.008, 0.008, 0.004]);
  }
  if (m.detail) m.ellipsoid(back, cloth(trim), [0, 0.04, 0.089], [0.067, 0.011, 0.006], undefined, 0.52);
}

function overalls(m: Model, body: Group, back: Group, outfit: Outfit) {
  const [, fabric, trim, pants, design] = outfit;
  const outer = cloth(fabric);
  const daisy = design === "daisy";
  m.ellipsoid(body, outer, [0, 0.02, 0], [0.127, 0.056, 0.096], undefined, daisy ? 0.83 : 0.55);
  m.ellipsoid(body, outer, [0, 0.075, 0.089], [0.071, 0.04, 0.01], undefined, 0.5);

  if (daisy) {
    emblem(m, m.group(body, [0, 0.064, 0.101]), "flower", 0.04, ivory);
    for (const s of sides) {
      m.ellipsoid(
        back,
        cloth(pants),
        [0.052 * s, 0.018, 0.088],
        [0.037, 0.029, 0.01],
        [0, 0.29 * s, 0.11 * s],
        0.57,
      );
    }
  } else {
    m.loft(
      body,
      cloth(pants),
      [
        [0.026, 0.004, 0.004, 0, 0.1],
        [0.039, 0.036, 0.007, 0, 0.1],
        [0.08, 0.037, 0.007, 0, 0.101],
      ],
      0.6,
    );
    m.ellipsoid(body, cloth(trim), [0, 0.076, 0.108], [0.035, 0.002, 0.002], undefined, 0.5);
    m.ellipsoid(body, gold, [0.024, 0.067, 0.108], [0.007, 0.008, 0.002], undefined, 0.55);

    // A tool loop holds a wooden pencil beside the square workwear bib.
    if (m.detail) {
      m.ellipsoid(body, yellow, [-0.072, 0.065, 0.096], [0.006, 0.03, 0.006], [0, 0, 0.16], 0.62);
      m.ellipsoid(
        body,
        cloth(pants),
        [-0.068, 0.052, 0.102],
        [0.014, 0.01, 0.006],
        [0, -0.29, 0.16],
        0.51,
      );
    }
    m.ellipsoid(back, cloth(pants), [0, 0.074, 0.088], [0.069, 0.034, 0.01], undefined, 0.56);
    m.ellipsoid(back, leather, [0, 0.077, 0.099], [0.034, 0.016, 0.005], undefined, 0.48);
  }
  for (const side of sides) {
    m.tube(
      body,
      outer,
      [
        [side * 0.051, 0.088, 0.089],
        [side * 0.061, 0.15, 0.054],
        [side * 0.062, 0.16, 0],
        [side * 0.061, 0.15, -0.054],
        [side * 0.047, 0.105, -0.081],
        [side * (daisy ? -0.034 : 0.041), 0.049, -0.091],
      ],
      0.015,
    );
    m.ellipsoid(body, gold, [side * 0.051, 0.098, 0.101], [0.01, 0.01, 0.006]);
  }
}

function crossbody(m: Model, body: Group, back: Group, trim: string) {
  m.tube(
    body,
    cloth(ivory),
    [
      [0, 0.014, 0.089],
      [0, 0.088, 0.091],
      [0, 0.143, 0.079],
    ],
    0.005,
  );
  for (const side of sides) {
    m.tube(
      side > 0 ? body : back,
      cloth(trim),
      [
        [-side * 0.064, 0.155, 0.048],
        [-side * 0.044, 0.12, 0.088],
        [0, 0.086, 0.101],
        [side * 0.076, 0.037, 0.085],
        [side * 0.113, 0.018, 0.048],
        [side * 0.122, 0.013, 0],
      ],
      0.014,
    );
  }
  const pack = m.group(body, [0.045, 0.046, 0.11], [0.01, 0.23, 0.28]);
  m.ellipsoid(pack, cloth(trim), [0, 0, 0], [0.074, 0.04, 0.024], undefined, 0.61);
  m.ellipsoid(pack, cloth("#257E8A"), [0, -0.006, 0.02], [0.061, 0.023, 0.008], undefined, 0.56);
  m.ellipsoid(pack, cloth(ivory), [0, 0.012, 0.028], [0.057, 0.003, 0.003], undefined, 0.56);
  m.ellipsoid(pack, gold, [0.037, 0.004, 0.032], [0.005, 0.011, 0.004], [0, 0, 0.2], 0.58);
}
function hoodie(m: Model, body: Group, back: Group, outfit: Outfit) {
  const [, fabric, trim, , design] = outfit;
  const outer = cloth(fabric);
  const star = design === "starlight";
  const bag = design === "sling";
  const contrast = star ? lilac : bag ? ivory : trim;
  rolledBand(m, body, contrast, 0.005, 0.121, 0.087, 0.019);
  // A tapered hood folded against the back and a scooped kangaroo pocket.
  m.loft(body, outer, [
    [0.041, 0.008, 0.009, 0, -0.094],
    [0.055, 0.051, 0.027, 0, -0.099],
    [0.093, 0.108, 0.048, 0, -0.093],
    [0.135, 0.128, 0.073, 0, -0.069],
    [0.155, 0.121, 0.087, 0, -0.053],
    [0.171, 0.096, 0.071, 0, -0.049],
  ]);

  if (m.detail) {
    m.tube(
      body,
      outer,
      [
        [0, 0.05, -0.12],
        [0, 0.091, -0.141],
        [0, 0.139, -0.142],
      ],
      0.003,
    );
    m.tube(
      body,
      cloth(contrast),
      [
        [-0.124, 0.143, -0.053],
        [-0.091, 0.148, -0.118],
        [0, 0.148, -0.14],
        [0.091, 0.148, -0.118],
        [0.124, 0.143, -0.053],
      ],
      0.009,
    );
  }
  if (bag) {
    crossbody(m, body, back, trim);
    return;
  }
  const pocket = star ? "#AB8BFF" : "#C81D38";
  m.loft(
    body,
    cloth(pocket),
    [
      [0.016, 0.066, 0.008, 0, 0.081],
      [0.024, 0.086, 0.018, 0, 0.082],
      [0.035, 0.078, 0.016, 0, 0.084],
      [0.05, 0.052, 0.011, 0, 0.09],
      [0.057, 0.046, 0.006, 0, 0.091],
    ],
    0.82,
  );

  if (star) {
    emblem(m, m.group(body, [0, 0.088, 0.101], [-0.12, 0, 0]), "star", 0.042, yellow);
    emblem(m, m.group(back, [0, 0.099, 0.143]), "star", 0.039, lilac);
  } else {
    for (const s of sides)
      m.ellipsoid(
        body,
        cloth(trim),
        [0.103 * s, 0.066, 0],
        [0.026, 0.063, 0.065],
        [0, 0, 0.12 * s],
        0.69,
      );
    for (const panel of [body, back]) {
      const bolt = m.group(panel, [0, 0.089, panel === body ? 0.102 : 0.145], [-0.08, 0, 0]);
      m.loft(
        bolt,
        cloth(yellow),
        [
          [-0.046, 0.001, 0.005, -0.021, panel === body ? 0 : -0.034],
          [-0.016, 0.014, 0.005, -0.006, panel === body ? 0 : -0.008],
          [0.004, 0.024, 0.005, 0.005],
          [0.005, 0.018, 0.005, -0.01],
          [0.043, 0.019, 0.005, 0.012],
        ],
        0.43,
      );
    }
  }
  for (const side of sides) {
    m.tube(
      body,
      cloth(ivory),
      [
        [side * 0.054, 0.142, 0.079],
        [side * 0.049, 0.118, 0.089],
        [side * 0.055, 0.084 + side * 0.004, 0.099],
      ],
      0.005,
    );
    if (m.detail) {
      m.ellipsoid(
        body,
        gold,
        [side * 0.055, 0.082 + side * 0.004, 0.099],
        [0.006, 0.009, 0.006],
        undefined,
        0.62,
      );
      m.ellipsoid(body, gold, [side * 0.054, 0.142, 0.077], [0.009, 0.009, 0.004]);
      m.tube(
        body,
        cloth(pocket),
        [
          [side * 0.044, 0.056, 0.094],
          [side * 0.053, 0.046, 0.096],
          [side * 0.074, 0.033, 0.091],
        ],
        0.004,
      );
    }
  }
}

function varsity(m: Model, body: Group, back: Group, outfit: Outfit) {
  const [, , trim, , design] = outfit;
  m.ellipsoid(body, cloth(trim), [0, 0.005, 0], [0.118, 0.019, 0.086], undefined, 0.58);

  if (design === "track") {
    for (const panel of [body, back]) chevrons(m, panel, ivory, trim);
    if (m.detail) {
      m.tube(
        body,
        cloth(trim),
        [
          [0, 0.148, 0.073],
          [0, 0.119, 0.086],
          [0, 0.09, 0.095],
        ],
        0.004,
      );
      m.ellipsoid(body, silver, [0, 0.113, 0.095], [0.006, 0.012, 0.005], undefined, 0.58);
    }
    return;
  }
  if (design === "basketball") {
    for (const panel of [body, back]) {
      seven(m, m.group(panel, [0, 0.077, 0.096], [-0.06, 0, 0]), panel === body ? 1 : 1.16);
      for (const s of sides) {
        m.loft(
          panel,
          cloth(trim),
          [
            [0.089, 0.006, 0.006, 0.099 * s, 0.059],
            [0.126, 0.028, 0.019, 0.084 * s, 0.055],
            [0.141, 0.025, 0.023, 0.079 * s, 0.047],
            [0.15, 0.017, 0.023, 0.077 * s, 0.038],
          ],
          0.62,
        );
      }
    }
    if (m.detail) m.ellipsoid(body, cloth(ivory), [0, 0.005, 0], [0.119, 0.004, 0.087], undefined, 0.55);
    return;
  }
}

function jacket(m: Model, body: Group, outfit: Outfit, accent: string) {
  const [cut, fabric, trim, pants] = outfit;
  const outer = cloth(fabric);
  const ribbed = m.detail && cut !== "blazer" && cut !== "robot";
  if (outfit[4] === "rose" || outfit[4] === "college") return openJacket(m, body, outfit);
  m.ellipsoid(
    body,
    cut === "robot" ? pants : cloth(pants),
    [0, 0.003, 0],
    [0.118, 0.023, 0.071],
    undefined,
    0.72,
  );
  m.loft(
    body,
    cut === "robot" ? fabric : cut === "overalls" ? cloth(trim) : outer,
    [
      [-0.009, 0.085, 0.064],
      [0.003, 0.112, 0.079],
      [0.025, 0.123, 0.089],
      [0.05, 0.125, 0.092],
      [0.091, 0.12, 0.09],
      [0.123, 0.118, 0.084],
      [0.139, 0.106, 0.08],
      [0.148, ribbed ? 0.084 : 0.09, ribbed ? 0.067 : 0.073],
      [0.165, 0.055, 0.052],
    ],
    0.76,
    (color, x, y) => {
      // Contact shading under the chin and at the sleeve seams follows the pose.
      const neck = Math.max(0, y - 0.085) * 4;
      const seams = Math.max(0, Math.abs(x) - 0.073) * 5;
      color.multiplyScalar(1 - neck - seams);
    },
  );
  if (cut === "robot") {
    if (m.detail) {
      m.ellipsoid(body, "#779AB3", [0, 0.082, 0.078], [0.085, 0.056, 0.019], undefined, 0.56);
      m.ellipsoid(body, ink, [0, 0.081, -0.08], [0.067, 0.046, 0.017], undefined, 0.61);
      for (const y of [0.066, 0.081, 0.096]) {
        m.ellipsoid(body, "#A5BFCE", [0, y, -0.097], [0.042, 0.003, 0.004], undefined, 0.62);
      }
    }
    m.ellipsoid(body, ink, [0, 0.082, 0.084], [0.074, 0.047, 0.016], undefined, 0.54);
    for (const i of [-1, 0, 1]) {
      m.ellipsoid(
        body,
        { color: i === 1 ? accent : trim, finish: "light" },
        [i * 0.035, 0.082, 0.1],
        [0.011, 0.024, 0.005],
        undefined,
        0.56,
      );
    }
    return;
  }

  if (ribbed) {
    // Raised ribbing bridges the collar and the shoulder seam on both sides.
    m.loft(
      body,
      cloth(trim),
      [
        [0.138, 0.092, 0.074],
        [0.144, 0.099, 0.078],
        [0.15, 0.094, 0.076],
        [0.164, 0.079, 0.064],
        [0.169, 0.071, 0.061],
        [0.169, 0.058, 0.054],
      ],
      0.76,
    );
    if (cut === "varsity") {
      m.loft(
        body,
        cloth(ivory),
        [
          [0.151, 0.094, 0.076],
          [0.156, 0.089, 0.072],
        ],
        0.76,
      );
    }
  }

  const back = m.group(body, [0, 0, 0], [0, Math.PI, 0]);
  switch (cut) {
    case "varsity":
      return varsity(m, body, back, outfit);
    case "hoodie":
      return hoodie(m, body, back, outfit);
    case "overalls":
      return overalls(m, body, back, outfit);
    case "blazer":
      return blazer(m, body, back, outfit);
  }
}

function sleeve(m: Model, arm: Group, side: number, outfit: Outfit, skin: string, fit: Proportions) {
  const [cut, fabric, trim, , design] = outfit;
  const robot = cut === "robot";
  const sleeveColor =
    design === "college" ? "#FFF1DE" : cut === "overalls" || design === "basketball" ? trim : fabric;
  const cuff =
    design === "academy" || design === "sailor" || design === "sling"
      ? ivory
      : design === "starlight"
        ? lilac
        : design === "bolt" || design === "rose" || design === "biker"
          ? trim
          : fabric;
  if (design === "daisy" || design === "trail") {
    const puff = design === "daisy";
    m.ellipsoid(arm, skinPaint(skin), [0, -0.099, 0], [0.032, 0.034, 0.032]);
    m.loft(arm, cloth(sleeveColor), [
      [-0.082, 0.037, 0.038],
      [-0.067, 0.051, 0.052],
      [-0.046, puff ? 0.061 : 0.051, puff ? 0.06 : 0.05],
      [-0.014, puff ? 0.06 : 0.05, puff ? 0.058 : 0.049],
      [0.021, 0.042, 0.043],
      [0.033, 0.021, 0.026],
    ]);
    rolledBand(m, arm, puff ? fabric : "#F6DCA6", -0.078, 0.052, 0.052, puff ? 0.009 : 0.016);
    if (!puff) rolledBand(m, arm, leather, -0.108, 0.037, 0.038, 0.007);
  } else {
    m.loft(
      arm,
      robot ? sleeveColor : cloth(sleeveColor),
      [
        [-0.105, 0.035, 0.035],
        [-0.089, 0.048, 0.048],
        [-0.065, 0.052, 0.051],
        [-0.012, 0.05, 0.048],
        [0.013, 0.046, 0.046],
        [0.039, 0.032, 0.034],
        [0.052, 0.013, 0.015],
      ],
      1,
      (c, x, y) => c.multiplyScalar(1 - Math.max(0, -side * x) * 7 - Math.max(0, y) * 6),
    );
    m.ellipsoid(arm, robot ? ink : cloth(cuff), [0, -0.105, 0], [0.044, 0.018, 0.044], undefined, 0.6);

    if (cut === "varsity" || robot || design === "sailor" || design === "academy") {
      m.ellipsoid(
        arm,
        robot ? trim : cloth(cuff === ivory ? fabric : ivory),
        [0, -0.106, 0],
        [0.045, m.detail ? 0.005 : 0.007, 0.045],
        undefined,
        0.58,
      );
    }
    if (design === "track" || design === "basketball") {
      rolledBand(m, arm, ivory, -0.039, 0.054, 0.054, 0.01);
      rolledBand(m, arm, design === "track" ? trim : fabric, -0.06, 0.055, 0.054, 0.006);
    }
    if (design === "bolt") rolledBand(m, arm, trim, -0.051, 0.055, 0.055, 0.017);
    if (design === "biker") rolledBand(m, arm, trim, -0.021, 0.052, 0.052, 0.007);
    if (m.detail && !robot) {
      // Tension fold where a roomy sleeve gathers into its cuff.
      m.ellipsoid(
        arm,
        cloth(sleeveColor),
        [0, -0.079, 0.001],
        [0.051, 0.017, 0.051],
        [0.12, 0, side * 0.11],
        0.84,
      );
      m.tube(
        arm,
        cloth(sleeveColor),
        [
          [side * 0.043, 0.009, -0.008],
          [side * 0.049, -0.024, -0.012],
          [side * 0.05, -0.067, -0.012],
        ],
        0.0025,
      );
    }
  }
  // A rounded hand with a tucked thumb keeps a clear shape during a wave.
  const palm = m.group(arm, [0, -0.139, 0.006]);
  palm.scale.y = fit.leg / arm.scale.y;
  const glove = robot ? fabric : skinPaint(skin);
  m.ellipsoid(palm, glove, [0, 0, 0], [0.035, 0.039, 0.036], undefined, robot ? 0.62 : 0.97,
    (c, _, y) => c.multiplyScalar(1 - Math.max(0, y) * 10));
  if (m.detail) m.ellipsoid(palm, glove, [-side * 0.021, 0, 0.022], [0.014, 0.02, 0.013],
    [0.17, 0, -side * 0.48]);
}

// Keep footwear coordinated with the selected garment even when the player's
// platform accent is a different color.
function shoeColors([, fabric, trim, , design]: Outfit): [upper: string, stripe: string] {
  switch (design) {
    case "academy":
      return [ink, leather];
    case "trail":
      return [leather, "#DE9D50"];
    case "starlight":
      return [lilac, fabric];
    case "rose":
    case "college":
      return ["#FFF8F5", "#EFE5DE"];
    case "bolt":
      return [fabric, ivory];
    case "basketball":
    case "biker":
      return [fabric, trim];
    case "robot":
      return [ivory, trim];
    default:
      return [ivory, fabric];
  }
}
function sneaker(m: Model, leg: Group, side: number, outfit: Outfit, fit: Proportions) {
  // The ankle is 0.086 units above the sole. Extend the trousers to that
  // seam, retaining the sole, toe cap, socks and laces at shoe scale.
  const shoe = m.group(leg, [side * 0.004, -fit.hip, 0]);
  const foot = fit.leg * 1.05;
  shoe.scale.setScalar(foot);
  leg = m.group(leg, [0, 0, 0]);
  leg.scale.set(fit.leg, (fit.hip - 0.086 * foot) / 0.09, fit.leg);
  const [cut, fabric, trim, pants, design] = outfit;
  const robot = cut === "robot";
  const boots = design === "trail" || design === "biker";
  const dress = design === "academy";
  const white = design === "college" || design === "rose";
  const high = design === "basketball" || design === "starlight" || boots;
  if (design === "track" || design === "daisy") {
    // Knee socks are continuous under the shorts so the walking cycle can never expose a gap.
    const track = design === "track";
    m.ellipsoid(leg, cloth(ivory), [0, -0.062, 0], [0.043, 0.044, 0.044], undefined, 0.68);
    m.loft(
      leg,
      cloth(pants),
      [
        [-0.047, 0.056, 0.056],
        [-0.036, 0.06, 0.061],
        [-0.019, 0.06, 0.063],
        [0.028, 0.049, 0.049],
      ],
      track ? 0.65 : 0.9,
    );
    rolledBand(m, leg, track ? fabric : "#FFA872", -0.041, 0.061, 0.062, 0.01);
    if (track) {
      rolledBand(m, leg, trim, -0.061, 0.045, 0.046, 0.005);
      if (m.detail) rolledBand(m, leg, fabric, -0.074, 0.046, 0.046, 0.003);
    }
  } else if (white) {
    const flare = design === "rose" ? 0.009 : -0.004;
    m.loft(leg, cloth(pants), [
      [-0.103 - flare, 0.058, 0.06, -side * 0.001],
      [-0.096 - flare, 0.063 + flare / 2, 0.067, -side * 0.001],
      [-0.088 - flare, 0.065 + flare / 2, 0.069, -side * 0.001],
      [-0.05, 0.061, 0.067, -side * 0.005],
      [-0.015, 0.062, 0.079, -side * 0.011],
      [0.017, 0.058, 0.076, -side * 0.013],
      [0.031, 0.052, 0.063, -side * 0.016],
    ], 0.71, (c, x, y) => {
      const hem = Math.max(0, 1 - Math.abs(y + 0.096 + flare) * 125);
      c.multiplyScalar(1 + 0.29 * hem - Math.max(0, y + 0.045) * 5 - Math.abs(x) * 3);
    });
    if (m.detail) {
      m.tube(leg, cloth("#404860"), [
        [side * 0.043, 0.009, 0.023],
        [side * 0.054, -0.049, 0.022],
        [side * (0.062 + flare / 2), -0.09 - flare, 0.021],
      ], 0.0022);
    }
  } else if (m.detail && !robot) {
    // Ease at the knee and a double fold above the ankle.
    m.loft(
      leg,
      cloth(pants),
      [
        [-0.112, 0.045, 0.045],
        [-0.088, 0.047, 0.048],
        [-0.077, 0.055, 0.054, 0, 0.002],
        [-0.069, 0.055, 0.055, 0, 0.002],
        [-0.061, 0.052, 0.051],
        [-0.043, 0.056, 0.058],
        [-0.009, 0.056, 0.056],
        [0.025, 0.043, 0.043],
      ],
      0.79,
      (c, _, y) => c.multiplyScalar(1 - Math.abs(y + 0.058) * 6),
    );
    m.tube(
      leg,
      cloth(pants),
      [
        [side * 0.054, -0.012, -0.009],
        [side * 0.055, -0.044, -0.009],
        [side * 0.052, -0.079, -0.008],
      ],
      0.003,
    );
  } else {
    m.ellipsoid(leg, pants, [0, -0.034, 0], [0.054, 0.072, 0.056], undefined, 0.69, (c, _, y) =>
      c.multiplyScalar(1 - Math.abs(y + 0.023) * 5),
    );
  }

  if (design === "trail") {
    const pouch = m.group(leg, [side * 0.045, -0.043, 0.036], [0, side * 0.67, 0]);
    m.ellipsoid(pouch, cloth(fabric), [0, 0, 0], [0.032, 0.029, 0.013], undefined, 0.56);
    if (m.detail) {
      m.ellipsoid(pouch, cloth("#459478"), [0, 0.013, 0.012], [0.033, 0.012, 0.005], undefined, 0.6);
      m.ellipsoid(pouch, gold, [0, 0.009, 0.016], [0.005, 0.005, 0.003]);
    }
  }
  const [upper, stripe] = shoeColors(outfit);
  const toe = white ? "#F5EDE6" : boots ? ink : dress ? upper : design === "bolt" ? trim : "#F5E7D5";
  const sole = white ? "#F7EDE6" : boots ? "#2B2731" : dress ? "#45263A" : "#F4EADB";
  m.loft(
    shoe,
    upper,
    [
      [0.015, 0.057, 0.081, 0, 0.023],
      [0.029, 0.063, 0.088, 0, 0.023],
      [0.047, 0.062, 0.086, 0, 0.022],
      [0.063, 0.057, 0.071, 0, 0.014],
      [0.079, 0.054, 0.054],
      [0.088, 0.051, 0.05],
    ],
    0.8,
  );

  if (high) {
    rolledBand(m, shoe, stripe, 0.094, 0.062, 0.061, 0.019);
    if (m.detail) rolledBand(m, shoe, boots ? upper : ivory, 0.094, 0.063, 0.062, 0.005);
  } else if (!white) {
    m.ellipsoid(shoe, stripe, [0, 0.074, 0], [0.06, 0.016, 0.06], undefined, 0.6);
  }
  if (!m.detail) {
    m.ellipsoid(shoe, sole, [0, 0.014, 0.023], [0.065, 0.014, 0.091], undefined, 0.55,
      white ? (c, _, y) => { if (y < 0) c.set(fabric); } : undefined);
    m.ellipsoid(shoe, stripe, [0, 0.058, 0.073], [0.038, 0.014, 0.028], [0.35, 0, 0], 0.65);
    return;
  }
  // Moulded midsole, wraparound toe guard and contrast heel counter.
  m.loft(
    shoe,
    white ? fabric : boots ? ink : "#BBA089",
    [
      [0, 0.058, 0.084, 0, 0.023],
      [0.004, 0.064, 0.09, 0, 0.023],
      [0.01, 0.065, 0.091, 0, 0.023],
    ],
    0.76,
  );
  m.loft(
    shoe,
    sole,
    [
      [0.008, 0.063, 0.09, 0, 0.023],
      [0.012, 0.067, 0.093, 0, 0.023],
      [0.023, 0.067, 0.093, 0, 0.023],
      [0.027, 0.064, 0.091, 0, 0.023],
    ],
    0.76,
  );
  m.loft(
    shoe,
    toe,
    [
      [0.022, 0.056, 0.038, 0, 0.075],
      [0.041, 0.055, 0.036, 0, 0.076],
      [0.05, 0.049, 0.031, 0, 0.076],
      [0.055, 0.038, 0.019, 0, 0.079],
    ],
    0.88,
  );
  m.loft(
    shoe,
    white ? fabric : stripe,
    [
      [0.027, 0.046, 0.046, 0, -0.022],
      [0.04, 0.047, 0.047, 0, -0.022],
      [0.067, 0.042, 0.04, 0, -0.024],
    ],
    0.64,
  );
  if (!white) m.ellipsoid(shoe, upper, [0, 0.062, -0.061], [0.014, 0.027, 0.006], [-0.15, 0, 0], 0.55);
  if (dress) {
    const strap = m.group(shoe, [0, 0.066, 0.073], [0.51, 0, 0]);
    m.ellipsoid(strap, upper, [0, 0, 0], [0.052, 0.009, 0.016], undefined, 0.5);
    m.ellipsoid(strap, gold, [0, 0.009, 0], [0.024, 0.005, 0.006], undefined, 0.52);
    return;
  }
  // The tongue and laces follow the slope of the vamp.
  const tongue = m.group(shoe, [0, 0.065, 0.068], [0.45, 0, 0]);
  if (white) {
    // Match the narrow outsole and eye stays to the jacket, leaving the toe white.
    for (const s of sides) {
      m.ellipsoid(tongue, fabric, [s * 0.032, 0.003, 0], [0.007, 0.006, 0.022], undefined, 0.68);
    }
  }
  m.ellipsoid(
    tongue,
    white ? "#D9CAC0" : boots || design === "basketball" ? stripe : fabric,
    [0, 0, 0],
    [0.038, 0.01, 0.026],
    undefined,
    0.55,
  );
  for (const s of sides) {
    m.tube(
      tongue,
      design === "trail" ? yellow : white ? "#FFFFFF" : ivory,
      [
        [s * 0.031, 0.006, white ? s * 0.012 : -0.014],
        [s * 0.017, 0.012, white ? s * 0.012 : -0.01],
        [0, 0.014 + s * 0.003, white ? s * 0.012 : 0],
        [-s * 0.017, 0.012, white ? s * 0.012 : 0.01],
        [-s * 0.031, 0.006, white ? s * 0.012 : 0.014],
      ],
      0.004,
    );
  }
}

export function dressAvatar(m: Model, rig: Group, id: string, accent: string, skin: string, fit: Proportions): void {
  const outfit = getAvatarCostume(id);
  const body = m.group(rig.getObjectByName("torso")!, [0, 0, 0.018]);
  body.scale.set(fit.shoulder, fit.body / 0.167, fit.shoulderDepth);
  m.ellipsoid(
    body,
    outfit[0] === "robot" ? ink : skinPaint(skin),
    [0, 0.173, 0.006],
    [fit.neckWidth, 0.053, fit.neckWidth],
    undefined,
    1,
    (c, _, y) => c.multiplyScalar(1 - 0.32 * Math.min(1, Math.max(0, (y + 0.01) * 35))),
  );
  jacket(m, body, outfit, accent);
  if (outfit[0] === "blazer" && outfit[4] !== "rose") {
    // A turned-up collar frames the neck above the lapels.
    m.loft(body, cloth(outfit[4] === "biker" ? outfit[1] : ivory), [
      [0.145, 0.061, 0.059, 0, 0.006],
      [0.164, 0.054, 0.052, 0, 0.006],
      [0.17, 0.05, 0.05, 0, 0.006],
      [0.17, 0.045, 0.045, 0, 0.006],
    ]);
  }
  for (const side of sides) {
    const name = side > 0 ? "left" : "right";
    // The source clips rotate each arm inward 30–45° from the bind pose.
    const arm = m.group(
      rig.getObjectByName(`arm-${name}`)!,
      [side * 0.01, 0, 0.009],
      [-0.09, 0, side * (Math.PI / 4 + fit.stance)],
    );
    arm.scale.set(fit.leg, fit.arm / 0.176, fit.leg);
    sleeve(m, arm, side, outfit, skin, fit);
    const leg = m.group(
      rig.getObjectByName(`leg-${name}`)!,
      [side * (0.068 * fit.leg - 0.08357), 0, 0],
      [0, side * 0.13, 0],
    );
    sneaker(m, leg, side, outfit, fit);
  }
}
