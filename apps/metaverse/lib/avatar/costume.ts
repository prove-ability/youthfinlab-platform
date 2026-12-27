import type { Group } from "three";
import type { Model } from "./model";

const ivory = "#FFF6DF";
const gold = { color: "#FFBE50", finish: "metal" } as const;
const ink = "#202C43";
const cloth = (color: string) => ({ color, finish: "cloth" }) as const;
const skinPaint = (color: string) => ({ color, finish: "skin" }) as const;

type Cut = "varsity" | "blazer" | "hoodie" | "overalls" | "robot";
type Outfit = [cut: Cut, jacket: string, trim: string, pants: string];
const defaultOutfit: Outfit = ["varsity", "#087552", "#094336", ink];
const outfits: Record<string, Outfit> = {
  "char-female-a": ["blazer", "#D55572", "#7D264E", "#562E54"],
  "char-female-b": defaultOutfit,
  "char-female-c": ["hoodie", "#7766DF", "#44369A", "#383467"],
  "char-female-d": ["varsity", "#FFAA26", "#952E27", "#355387"],
  "char-female-e": ["overalls", "#E17946", "#FFD799", "#80403C"],
  "char-female-f": ["blazer", "#36314B", "#A488EE", "#242035"],
  "char-male-a": ["blazer", "#2857A1", "#EC5E45", "#253457"],
  "char-male-b": ["hoodie", "#04AA98", "#155773", "#244168"],
  "char-male-c": ["varsity", "#2779D6", "#163978", "#243D66"],
  "char-male-d": ["blazer", "#293650", "#5485B6", ink],
  "char-male-e": ["overalls", "#3E9487", "#D4EAB1", "#284955"],
  "char-male-f": ["hoodie", "#E7364C", "#8A1F45", "#30263D"],
  "char-robot": ["robot", "#E4F4FF", "#5DF4CB", ink],
};

export function getAvatarCostume(id: string): Outfit {
  return outfits[id] ?? defaultOutfit;
}

function jacket(m: Model, body: Group, outfit: Outfit, accent: string) {
  const [cut, fabric, trim, pants] = outfit;
  const outer = cloth(fabric);
  const ribbed = m.detail && cut !== "blazer" && cut !== "robot";
  m.ellipsoid(
    body,
    cut === "robot" ? pants : cloth(pants),
    [0, -0.005, 0],
    [0.118, 0.043, 0.076],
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
      [0.123, 0.112, 0.084],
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
      m.ellipsoid(
        body,
        "#779AB3",
        [0, 0.082, 0.078],
        [0.085, 0.056, 0.019],
        undefined,
        0.56,
      );
      m.ellipsoid(
        body,
        ink,
        [0, 0.081, -0.08],
        [0.067, 0.046, 0.017],
        undefined,
        0.61,
      );
      for (const y of [0.066, 0.081, 0.096]) {
        m.ellipsoid(
          body,
          "#A5BFCE",
          [0, y, -0.097],
          [0.042, 0.003, 0.004],
          undefined,
          0.62,
        );
      }
    }
    m.ellipsoid(
      body,
      ink,
      [0, 0.082, 0.084],
      [0.074, 0.047, 0.016],
      undefined,
      0.54,
    );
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
  if (cut === "blazer") {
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
    m.ellipsoid(
      body,
      cloth(trim),
      [0, 0.129, 0.095],
      [0.016, 0.016, 0.011],
      [0, 0, 0.78],
      0.56,
    );
    if (m.detail) {
      m.ellipsoid(
        body,
        gold,
        [0, 0.083, 0.107],
        [0.017, 0.003, 0.002],
        undefined,
        0.52,
      );
      m.ellipsoid(
        body,
        outer,
        [0.079, 0.091, 0.078],
        [0.022, 0.005, 0.004],
        [0, 0.42, 0.08],
        0.56,
      );
    }
    for (const side of [-1, 1]) {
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
    m.ellipsoid(body, gold, [0, 0.029, 0.092], [0.009, 0.009, 0.005]);
  } else if (cut === "overalls") {
    m.ellipsoid(
      body,
      outer,
      [0, 0.02, 0],
      [0.127, 0.056, 0.096],
      undefined,
      0.55,
    );
    m.ellipsoid(
      body,
      outer,
      [0, 0.075, 0.089],
      [0.071, 0.04, 0.01],
      undefined,
      0.5,
    );
    if (m.detail) {
      m.loft(
        body,
        outer,
        [
          [0.026, 0.004, 0.004, 0, 0.1],
          [0.039, 0.036, 0.007, 0, 0.1],
          [0.08, 0.037, 0.007, 0, 0.101],
        ],
        0.6,
      );
      m.ellipsoid(
        body,
        cloth(trim),
        [0, 0.076, 0.108],
        [0.035, 0.002, 0.002],
        undefined,
        0.5,
      );
      m.ellipsoid(
        body,
        cloth(pants),
        [0.024, 0.067, 0.108],
        [0.007, 0.008, 0.002],
        undefined,
        0.55,
      );
    }
    for (const side of [-1, 1]) {
      m.tube(
        body,
        outer,
        [
          [side * 0.051, 0.088, 0.089],
          [side * 0.061, 0.15, 0.054],
          [side * 0.062, 0.16, 0],
          [side * 0.061, 0.15, -0.054],
          [side * 0.051, 0.038, -0.084],
        ],
        0.015,
      );
      m.ellipsoid(
        body,
        gold,
        [side * 0.051, 0.098, 0.101],
        [0.01, 0.01, 0.006],
      );
    }
  } else {
    m.ellipsoid(
      body,
      cloth(trim),
      [0, 0.005, 0],
      [0.118, 0.019, 0.086],
      undefined,
      0.58,
    );
    if (cut === "hoodie") {
      // A tapered hood folded against the back and a scooped kangaroo pocket.
      m.loft(body, outer, [
        [0.041, 0.008, 0.009, 0, -0.094],
        [0.055, 0.051, 0.027, 0, -0.099],
        [0.093, 0.108, 0.048, 0, -0.093],
        [0.135, 0.128, 0.073, 0, -0.069],
        [0.155, 0.121, 0.087, 0, -0.053],
        [0.171, 0.096, 0.071, 0, -0.049],
      ]);
      m.loft(
        body,
        outer,
        [
          [0.016, 0.066, 0.008, 0, 0.081],
          [0.024, 0.08, 0.015, 0, 0.082],
          [0.035, 0.078, 0.016, 0, 0.084],
          [0.057, 0.052, 0.011, 0, 0.09],
          [0.068, 0.046, 0.006, 0, 0.091],
        ],
        0.82,
      );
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
          outer,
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
      for (const side of [-1, 1]) {
        m.tube(
          body,
          cloth(ivory),
          [
            [side * 0.027, 0.142, 0.079],
            [side * 0.023, 0.118, 0.093],
            [side * 0.03, 0.084 + side * 0.004, 0.099],
          ],
          0.005,
        );
        if (m.detail) {
          m.ellipsoid(
            body,
            gold,
            [side * 0.03, 0.082 + side * 0.004, 0.099],
            [0.006, 0.009, 0.006],
            undefined,
            0.62,
          );
          m.ellipsoid(
            body,
            gold,
            [side * 0.027, 0.142, 0.077],
            [0.009, 0.009, 0.004],
          );
          m.tube(
            body,
            outer,
            [
              [side * 0.044, 0.066, 0.093],
              [side * 0.053, 0.049, 0.096],
              [side * 0.074, 0.033, 0.091],
            ],
            0.004,
          );
        }
      }
    } else {
      m.tube(
        body,
        cloth(trim),
        [
          [0, 0.012, 0.086],
          [0, 0.067, 0.092],
          [0, 0.116, 0.084],
          [0, 0.151, 0.071],
        ],
        0.007,
      );
      if (m.detail) {
        m.ellipsoid(
          body,
          cloth(ivory),
          [0, 0.002, 0],
          [0.119, 0.004, 0.087],
          undefined,
          0.55,
        );
        for (const y of [0.035, 0.074, 0.113]) {
          const z = y > 0.1 ? 0.092 : 0.099;
          m.ellipsoid(
            body,
            gold,
            [0, y, z],
            [0.009, 0.009, 0.004],
            undefined,
            0.68,
          );
          m.ellipsoid(body, gold, [0, y, z + 0.003], [0.006, 0.006, 0.003]);
        }
        for (const side of [-1, 1]) {
          const welt = m.group(
            body,
            [side * 0.071, 0.045, 0.083],
            [0, side * 0.42, side * 0.61],
          );
          m.ellipsoid(
            welt,
            cloth(trim),
            [0, 0, 0],
            [0.012, 0.025, 0.003],
            undefined,
            0.54,
          );
          m.ellipsoid(
            welt,
            cloth(ivory),
            [side * 0.004, 0, 0.003],
            [0.005, 0.024, 0.004],
            undefined,
            0.55,
          );
          m.tube(
            body,
            outer,
            [
              [side * 0.116, 0.088, -0.035],
              [side * 0.1, 0.102, -0.059],
              [side * 0.067, 0.112, -0.078],
              [0, 0.12, -0.084],
            ],
            0.003,
          );
        }
      }
      if (!m.detail) {
        // Oversize the fasteners slightly so the jacket still reads at map scale.
        for (const y of [0.035, 0.074, 0.113]) {
          m.ellipsoid(
            body,
            gold,
            [0, y, y > 0.1 ? 0.093 : 0.101],
            [0.011, 0.011, 0.005],
          );
        }
        for (const side of [-1, 1]) {
          m.ellipsoid(
            body,
            ivory,
            [side * 0.071, 0.045, 0.085],
            [0.007, 0.024, 0.004],
            [0, side * 0.42, side * 0.61],
            0.54,
          );
        }
      }
      // Raised collegiate letter on the left breast.
      const patch = m.group(body, [0.053, 0.096, 0.086], [-0.13, 0.21, 0]);
      m.ellipsoid(
        patch,
        cloth(ivory),
        [-0.01, 0, 0],
        [0.007, 0.023, 0.005],
        undefined,
        0.45,
      );
      m.ellipsoid(
        patch,
        cloth(ivory),
        [0.004, 0.017, 0],
        [0.018, 0.006, 0.005],
        undefined,
        0.45,
      );
      m.ellipsoid(
        patch,
        cloth(ivory),
        [0, 0, 0],
        [0.015, 0.005, 0.005],
        undefined,
        0.45,
      );
    }
  }
}

function sleeve(
  m: Model,
  arm: Group,
  side: number,
  outfit: Outfit,
  skin: string,
) {
  const [cut, fabric, trim] = outfit;
  const robot = cut === "robot";
  const sleeveColor =
    cut === "varsity" ? ivory : cut === "overalls" ? trim : fabric;
  m.loft(
    arm,
    robot ? sleeveColor : cloth(sleeveColor),
    [
      [-0.105, 0.035, 0.035],
      [-0.089, 0.048, 0.048],
      [-0.065, 0.052, 0.051],
      [-0.012, 0.05, 0.048],
      [0.015, 0.041, 0.042],
      [0.031, 0.022, 0.025],
      [0.035, 0.008, 0.009],
    ],
    1,
    (c, x, y) =>
      c.multiplyScalar(1 - Math.max(0, -side * x) * 7 - Math.max(0, y) * 6),
  );
  m.ellipsoid(
    arm,
    robot ? ink : cloth(fabric),
    [0, -0.105, 0],
    [0.044, 0.018, 0.044],
    undefined,
    0.6,
  );
  m.ellipsoid(
    arm,
    robot ? trim : cloth(ivory),
    [0, -0.106, 0],
    [0.045, m.detail ? 0.005 : 0.007, 0.045],
    undefined,
    0.58,
  );
  if (m.detail) {
    if (!robot) {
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
  const glove = robot ? fabric : skinPaint(skin);
  m.ellipsoid(
    arm,
    glove,
    [0, -0.135, 0.006],
    [0.035, m.detail ? 0.032 : 0.04, 0.036],
    undefined,
    0.83,
    (c, _, y) => c.multiplyScalar(1 - Math.max(0, y) * 12),
  );
  if (m.detail) {
    // A relaxed curled hand. The little finger tucks up on the back edge.
    for (let i = 0; i < 4; i++) {
      const reach = [0.154, 0.158, 0.156, 0.15][i]!;
      m.ellipsoid(
        arm,
        glove,
        [-side * 0.006, -reach, 0.03 - i * 0.016],
        [0.025, 0.018, 0.011],
        [0, 0, -side * 0.11],
        robot ? 0.62 : 0.87,
        (c, _, y, z) =>
          c.multiplyScalar(1 - 0.32 * (z / 0.011) ** 2 - Math.max(0, y) * 9),
      );
    }
    m.ellipsoid(
      arm,
      glove,
      [-side * 0.021, -0.135, 0.035],
      [0.015, 0.02, 0.014],
      [0.17, 0, -side * 0.48],
    );
  }
}

function sneaker(
  m: Model,
  leg: Group,
  side: number,
  outfit: Outfit,
  accent: string,
) {
  const [cut, fabric, trim, pants] = outfit;
  const robot = cut === "robot";
  if (m.detail && !robot) {
    // Ease at the knee and a double fold above the ankle.
    m.loft(
      leg,
      cloth(pants),
      [
        [-0.109, 0.042, 0.044],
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
    m.ellipsoid(
      leg,
      pants,
      [0, -0.034, 0],
      [0.054, 0.086, 0.056],
      undefined,
      0.69,
      (c, _, y) => c.multiplyScalar(1 - Math.abs(y + 0.023) * 5),
    );
  }
  const shoe = m.group(leg, [0, -0.176, 0]);
  const upper = cut === "blazer" ? ink : ivory;
  const stripe = robot ? trim : accent;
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
  m.ellipsoid(shoe, stripe, [0, 0.074, 0], [0.06, 0.016, 0.06], undefined, 0.6);
  if (!m.detail) {
    m.ellipsoid(
      shoe,
      "#E0D8C9",
      [0, 0.014, 0.023],
      [0.065, 0.014, 0.091],
      undefined,
      0.55,
    );
    m.ellipsoid(
      shoe,
      stripe,
      [0, 0.058, 0.073],
      [0.038, 0.014, 0.028],
      [0.35, 0, 0],
      0.65,
    );
    return;
  }
  // Moulded midsole, wraparound toe guard and contrast heel counter.
  m.loft(
    shoe,
    "#BBA089",
    [
      [0, 0.058, 0.084, 0, 0.023],
      [0.004, 0.064, 0.09, 0, 0.023],
      [0.01, 0.065, 0.091, 0, 0.023],
    ],
    0.76,
  );
  m.loft(
    shoe,
    "#F4EADB",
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
    cut === "blazer" ? "#303C50" : "#EDDEC7",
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
    stripe,
    [
      [0.027, 0.046, 0.046, 0, -0.022],
      [0.04, 0.047, 0.047, 0, -0.022],
      [0.067, 0.042, 0.04, 0, -0.024],
    ],
    0.64,
  );
  m.ellipsoid(
    shoe,
    upper,
    [0, 0.062, -0.061],
    [0.014, 0.027, 0.006],
    [-0.15, 0, 0],
    0.55,
  );
  // The tongue and laces follow the slope of the vamp.
  const tongue = m.group(shoe, [0, 0.065, 0.068], [0.45, 0, 0]);
  m.ellipsoid(tongue, fabric, [0, 0, 0], [0.038, 0.01, 0.026], undefined, 0.55);
  for (const s of [-1, 1]) {
    m.tube(
      tongue,
      ivory,
      [
        [s * 0.031, 0.006, -0.014],
        [s * 0.017, 0.012, -0.01],
        [0, 0.014 + s * 0.003, 0],
        [-s * 0.017, 0.012, 0.01],
        [-s * 0.031, 0.006, 0.014],
      ],
      0.004,
    );
  }
}

export function dressAvatar(
  m: Model,
  rig: Group,
  id: string,
  accent: string,
  skin: string,
): void {
  const outfit = getAvatarCostume(id);
  const body = m.group(rig.getObjectByName("torso")!, [0, 0, 0.018]);
  m.ellipsoid(
    body,
    outfit[0] === "robot" ? ink : skinPaint(skin),
    [0, 0.173, 0.006],
    [0.054, 0.053, 0.053],
  );
  jacket(m, body, outfit, accent);
  for (const side of [-1, 1]) {
    const name = side > 0 ? "left" : "right";
    // The source clips rotate each arm inward 30–45° from the bind pose.
    const arm = m.group(
      rig.getObjectByName(`arm-${name}`)!,
      [side * 0.01, 0, 0.009],
      [-0.09, 0, side * 1.12],
    );
    sleeve(m, arm, side, outfit, skin);
    const leg = m.group(
      rig.getObjectByName(`leg-${name}`)!,
      [-side * 0.012, 0, 0.016],
      [0, side * 0.13, 0],
    );
    sneaker(m, leg, side, outfit, accent);
  }
}
