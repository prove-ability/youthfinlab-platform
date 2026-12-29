import type { EquippedCosmetics } from "@repo/utils/metaverse";
import type { Group } from "three";
import type { Model } from "./model";
import { EYE_HEIGHT } from "./proportions";

const sides = [-1, 1];
const ink = "#172039";
const ivory = "#fff5ea";
const gold = { color: "#ffbb35", finish: "metal" } as const;
const shine = { color: "#fffef4", finish: "light" } as const;
const glass = { color: "#141427", finish: "gloss" } as const;
const cyan = { color: "#59edff", finish: "light" } as const;
const cloth = (color: string) => ({ color, finish: "cloth" }) as const;
const graphite = { color: "#302742", finish: "metal" } as const;

// Pinched waist and bevels keep the star legible even from the side.
function sparkle(m: Model, parent: Group) {
  m.loft(parent, gold, [
    [-0.026, 0.001, 0.001],
    [-0.009, 0.007, 0.004],
    [-0.005, 0.012, 0.005],
    [0, 0.024, 0.006],
    [0.005, 0.012, 0.005],
    [0.009, 0.007, 0.004],
    [0.026, 0.001, 0.001],
  ]);
  if (m.detail) m.ellipsoid(parent, shine, [-0.002, 0.003, 0.006], [0.002, 0.004, 0.001]);
}

function eyewear(m: Model, head: Group, id: string | undefined, robot: boolean) {
  // Human cheek stars are fitted to the skin in sculptPortrait.
  if (id === "eye-blush-star" && robot) {
    for (const s of sides) {
      sparkle(
        m,
        m.group(head, [s * 0.12, 0.111, 0.195], [0.16, s * 0.16, s * -0.15]),
      );
    }
    return;
  }
  if (id !== "eye-glasses" && id !== "eye-sunglasses") return;

  if (!robot) head = m.group(head, [0, EYE_HEIGHT - 0.171, -0.007]);
  const dark = id === "eye-sunglasses";
  const frame = dark ? ink : graphite;
  for (const s of sides) {
    const lens = m.group(head, [s * 0.086, 0.177, 0.214], [0, s * 0.19, 0]);
    if (!robot) lens.scale.y = 0.89;
    if (dark) {
      m.ellipsoid(lens, frame, [0, 0, 0], [0.075, 0.056, 0.014], undefined, 0.46);
      m.ellipsoid(
        lens,
        { color: "#19274e", finish: "gloss" },
        [0, 0, 0.008],
        [0.066, 0.047, 0.012],
        undefined,
        0.51,
        (c, _, y) => {
          const sky = Math.max(0, y / 0.047);
          c.g += 0.052 * sky;
          c.b += 0.15 * sky;
        },
      );
      if (m.detail) {
        m.ellipsoid(lens, "#6f8dc4", [-0.026, 0.011, 0.02], [0.006, 0.028, 0.001], [0, 0, -0.56]);
        m.ellipsoid(lens, "#87a0ce", [-0.014, 0.013, 0.02], [0.002, 0.015, 0.001], [0, 0, -0.56]);
      }
    } else {
      const rim: [number, number, number][] = [];
      for (let i = 0; i <= 12; i++) {
        const a = (Math.PI * i) / 6;
        rim.push([0.066 * Math.cos(a), 0.062 * Math.sin(a), 0]);
      }
      m.tube(lens, frame, rim, m.detail ? 0.005 : 0.006);
      if (m.detail) {
        m.ellipsoid(
          lens,
          gold,
          [-s * 0.063, -0.001, 0.002],
          [0.005, 0.009, 0.004],
          [0, 0, -s * 0.2],
        );
        m.tube(
          lens,
          shine,
          [
            [-0.052, 0.017, 0.002],
            [-0.043, 0.032, 0.003],
            [-0.032, 0.042, 0.002],
          ],
          0.0025,
        );
      }
    }
    m.tube(
      head,
      frame,
      [
        [s * 0.147, 0.197, 0.202],
        [s * 0.183, 0.197, 0.19],
        [s * 0.226, 0.188, 0.035],
      ],
      0.006,
    );
    if (m.detail) {
      m.ellipsoid(lens, gold, [s * 0.068, 0.02, 0.004], [0.011, 0.008, 0.008], undefined, 0.56);
      m.ellipsoid(lens, graphite, [s * 0.07, 0.02, 0.012], [0.003, 0.003, 0.002]);
    }
  }
  m.tube(
    head,
    dark ? frame : gold,
    [
      [-0.025, 0.185, 0.226],
      [0, 0.193, 0.229],
      [0.025, 0.185, 0.226],
    ],
    dark ? 0.01 : 0.0045,
  );
}

function cap(m: Model, head: Group) {
  const blue = cloth("#245ad4");
  m.loft(
    head,
    blue,
    [
      [0.282, 0.247, 0.224, 0, -0.009],
      [0.298, 0.255, 0.235, 0, -0.009],
      [0.322, 0.253, 0.232, 0, -0.004],
      [0.344, 0.246, 0.225],
      [0.372, 0.23, 0.212],
      [0.396, 0.205, 0.193],
      [0.417, 0.174, 0.165],
      [0.433, 0.138, 0.128],
      [0.451, 0.066, 0.056],
      [0.456, 0.008, 0.007],
    ],
    0.71,
  );
  m.ellipsoid(head, "#19368a", [0, 0.29, 0.19], [0.209, 0.017, 0.135], [0.09, 0, 0], 0.8);
  m.ellipsoid(head, blue, [0, 0.297, 0.19], [0.209, 0.014, 0.135], [0.09, 0, 0], 0.8);
  m.ellipsoid(head, "#123774", [0, 0.456, 0], [0.023, 0.012, 0.023]);
  if (m.detail) {
    // A curved row of topstitching sits above the dark underside of the bill.
    m.tube(
      head,
      "#5786ec",
      [
        [-0.172, 0.298, 0.259],
        [-0.133, 0.296, 0.29],
        [-0.074, 0.295, 0.306],
        [0, 0.295, 0.311],
        [0.074, 0.295, 0.306],
        [0.133, 0.296, 0.29],
        [0.172, 0.298, 0.259],
      ],
      0.0016,
    );
    for (const s of sides) {
      m.tube(
        head,
        "#1849ac",
        [
          [0, 0.457, 0],
          [s * 0.04, 0.451, 0.051],
          [s * 0.084, 0.433, 0.116],
          [s * 0.105, 0.417, 0.149],
          [s * 0.123, 0.396, 0.174],
          [s * 0.139, 0.372, 0.191],
          [s * 0.149, 0.344, 0.203],
          [s * 0.154, 0.303, 0.204],
        ],
        0.002,
      );
    }
  }
  const badge = m.group(head, [0, 0.363, 0.215], [-0.55, 0, 0]);
  m.ellipsoid(badge, ivory, [0, 0, 0], [0.045, 0.045, 0.009]);
  sparkle(m, m.group(badge, [0, 0, 0.01]));
}

function crown(m: Model, head: Group) {
  const tiara = m.group(head, [0.013, 0.423, -0.016], [0, 0, -0.09]);
  // Revolve one hollow band with a scalloped upper edge and a rolled lip.
  const radii = [0.122, 0.136, 0.139, 0.133, 0.139, 0.139, 0.135, 0.123, 0.12, 0.122];
  const heights = [-0.009, -0.004, 0.005, 0.012, 0.05, 0.055, 0.06, 0.058, 0, -0.009];
  m.shell(tiara, gold, m.detail ? 96 : 36, 9, (angle, t, c) => {
    const row = Math.round(t * 9);
    const peak = row >= 5 && row <= 7 ? ((1 + Math.cos(angle * 6)) * 0.5) ** 2 : 0;
    const radius = radii[row]! + 0.012 * peak;
    const height = heights[row]! + 0.057 * peak;
    if (row >= 7) c.multiplyScalar(0.59);
    return [radius * Math.sin(angle), height, radius * Math.cos(angle)];
  });
  const jewels = ["#ec2664", "#20c697", "#6b54ff", "#24a8ee", "#ec2664", "#20c697"];
  jewels.forEach((color, i) => {
    const a = (Math.PI * i) / 3;
    const prong = m.group(tiara, [0.108 * Math.sin(a), 0, 0.108 * Math.cos(a)], [0, a, 0]);
    m.ellipsoid(prong, gold, [0, 0.117, 0.043], [0.016, 0.016, 0.016]);
    if (m.detail) {
      m.ellipsoid(prong, gold, [0, 0.033, 0.031], [0.024, 0.024, 0.008], [0, 0, 0.785], 0.52);
      m.ellipsoid(prong, shine, [-0.003, 0.043, 0.044], [0.003, 0.004, 0.001]);
    }
    m.ellipsoid(
      prong,
      { color, finish: "gloss" },
      [0, 0.033, 0.035],
      [0.018, 0.018, 0.01],
      [0, 0, 0.785],
      0.61,
    );
  });
}

function headband(m: Model, head: Group, headset: boolean) {
  const arch: [number, number, number][] = [
    [-0.255, 0.199, 0],
    [-0.194, 0.376, 0],
    [-0.104, 0.436, 0],
    [0, 0.453, 0],
    [0.104, 0.436, 0],
    [0.194, 0.376, 0],
    [0.255, 0.199, 0],
  ];
  m.tube(head, headset ? ink : "#dc4879", arch, headset ? 0.026 : 0.015);
  if (headset && m.detail) {
    m.tube(
      head,
      "#56c7f8",
      arch.map(([x, y]) => [x, y, 0.025]),
      0.005,
    );
  }
  for (const s of sides) {
    if (headset) {
      const cup = m.group(head, [s * 0.259, 0.185, 0], [0, (s * Math.PI) / 2, 0]);
      m.ellipsoid(cup, cloth("#2f3853"), [0, 0, -0.009], [0.084, 0.095, 0.029], undefined, 0.73);
      m.ellipsoid(cup, ink, [0, 0, 0.02], [0.078, 0.088, 0.034], undefined, 0.77);
      m.ellipsoid(cup, cyan, [0, 0, 0.05], [0.055, 0.059, 0.009]);
      m.ellipsoid(cup, "#283253", [0, 0, 0.052], [0.046, 0.05, 0.01]);
      if (m.detail) {
        const hinge = m.group(cup, [0, 0.083, 0], [0, 0, s * 0.1]);
        m.ellipsoid(hinge, graphite, [0, 0, 0], [0.03, 0.027, 0.017], undefined, 0.5);
        m.ellipsoid(hinge, cyan, [0, 0.002, 0.016], [0.016, 0.003, 0.003]);
        const band = m.group(cup, [0, 0, 0.009], [Math.PI / 2, 0, 0]);
        m.loft(
          band,
          { color: "#7a94ad", finish: "metal" },
          [
            [-0.004, 0.079, 0.088],
            [0, 0.081, 0.09],
            [0.005, 0.079, 0.088],
          ],
          0.8,
        );
        sparkle(m, m.group(cup, [0, 0, 0.063]));
      }
    } else {
      const ear = m.group(head, [s * 0.151, 0.393, 0], [0, s * 0.22, s * -0.35]);
      m.loft(
        ear,
        cloth("#ec6291"),
        [
          [-0.013, 0.087, 0.049],
          [0.04, 0.08, 0.051],
          [0.132, 0.018, 0.016],
          [0.14, 0.003, 0.003],
        ],
        0.72,
      );
      m.loft(ear, cloth("#ffcedd"), [
        [0.012, 0.05, 0.015, 0, 0.044],
        [0.03, 0.046, 0.014, 0, 0.047],
        [0.105, 0.004, 0.004, 0, 0.027],
      ]);
      if (s === 1 && m.detail) {
        const ribbon = m.group(ear, [0.025, 0.026, 0.064], [0, 0.08, -0.11]);
        for (const side of sides) {
          m.ellipsoid(
            ribbon,
            cloth("#d9326d"),
            [side * 0.026, 0, 0],
            [0.03, 0.021, 0.01],
            [0, -side * 0.16, side * 0.13],
            0.81,
          );
        }
        m.ellipsoid(ribbon, gold, [0, 0, 0.008], [0.012, 0.012, 0.009]);
      }
    }
  }
}

function bunny(m: Model, head: Group) {
  m.loft(
    head,
    cloth(ivory),
    [
      [0.31, 0.251, 0.235, 0, -0.01],
      [0.352, 0.249, 0.232, 0, -0.01],
      [0.399, 0.225, 0.21, 0, -0.01],
      [0.436, 0.173, 0.165, 0, -0.01],
      [0.461, 0.112, 0.102, 0, -0.01],
      [0.471, 0.033, 0.028, 0, -0.01],
    ],
    m.detail ? 0.89 : 0.71,
  );
  // Rounded rib knit rolled over the lower edge of the beanie.
  m.shell(head, cloth("#ffe2e4"), m.detail ? 160 : 20, m.detail ? 12 : 6, (a, t, c) => {
    const lat = Math.PI * (t - 0.5);
    const rib = m.detail ? Math.cos(40 * a) : 0;
    const r = Math.cos(lat) ** 0.48 * (1 + 0.007 * rib);
    const rounded = (n: number) => Math.sign(n) * Math.abs(n) ** 0.61;
    c.multiplyScalar(0.957 + 0.043 * rib);
    return [
      0.267 * r * rounded(Math.sin(a)),
      0.327 + 0.044 * Math.sin(lat),
      0.252 * r * rounded(Math.cos(a)) - 0.008,
    ];
  });
  for (const s of sides) {
    const ear = m.group(
      head,
      [s * 0.093, 0.512, -0.03],
      [s * 0.12, s * 0.1, s === 1 ? -0.42 : 0.12],
    );
    m.ellipsoid(ear, cloth(ivory), [0, 0, 0], [0.053, 0.102, 0.044], undefined, 0.85);
    m.ellipsoid(
      ear,
      cloth("#ff96ae"),
      [0, 0, 0.034],
      [0.031, 0.076, 0.015],
      undefined,
      0.86,
      (c, x, y) => c.multiplyScalar(0.91 + y * 1.9 + Math.abs(x) * 3),
    );
  }
  sparkle(m, m.group(head, [-0.118, 0.328, 0.242], [0, -0.15, 0]));
}

function beret(m: Model, head: Group) {
  const hat = m.group(head, [0.015, 0.348, -0.004], [0, 0, -0.146]);
  m.ellipsoid(hat, cloth("#8d1539"), [0, -0.022, 0], [0.247, 0.039, 0.232], undefined, 0.71);
  m.shell(hat, cloth("#c91c48"), m.detail ? 80 : 20, m.detail ? 28 : 10, (angle, t, c) => {
    const lat = (t - 0.5) * Math.PI;
    const crease = Math.cos(6 * angle + 0.65 * Math.sin(3 * angle));
    const r = Math.cos(lat) ** 0.81 * (1 + 0.018 * crease);
    c.multiplyScalar(0.83 + 0.23 * t + 0.06 * crease * r);
    return [
      0.013 + 0.277 * r * Math.sin(angle),
      0.028 + 0.095 * Math.sin(lat) + 0.007 * crease * r,
      0.248 * r * Math.cos(angle),
    ];
  });
  m.ellipsoid(hat, cloth("#9a143a"), [0.04, 0.134, 0], [0.014, 0.027, 0.014], [0, 0, -0.28]);
  sparkle(m, m.group(hat, [0.15, 0.019, 0.217], [0.11, 0.49, 0]));
}

export function accessorize(m: Model, joint: Group, equipped: EquippedCosmetics): void {
  const robot = equipped.character === "char-robot";
  eyewear(m, joint, equipped.eyewear, robot);
  // Fit the band to the helmet's lower, wider profile.
  const head = robot ? m.group(joint, [0, 0.013, 0]) : joint;
  if (robot) head.scale.y = 0.94;
  // Keep the ten-sided map shell clear of the fringe between its vertices.
  const dome = () => {
    if (m.detail) return head;
    const cover = m.group(head, [0, 0, 0]);
    cover.scale.set(1.055, 1, 1.055);
    return cover;
  };
  switch (equipped.hat) {
    case "hat-crown":
      return crown(m, head);
    case "hat-cap":
      return cap(m, dome());
    case "hat-cat-ears":
      return headband(m, head, false);
    case "hat-headset":
      return headband(m, head, true);
    case "hat-bunny":
      return bunny(m, dome());
    case "hat-beret":
      return beret(m, head);
  }
}

// Oversized glass eyes keep their highlights down to thumbnail size.
function petEyes(m: Model, pet: Group, sprout: boolean) {
  for (const side of sides) {
    const eye = m.group(pet, [side * 0.04, sprout ? 0.008 : 0.02, 0.081], [-0.05, side * 0.23, 0]);
    m.ellipsoid(eye, glass, [0, 0, 0], [0.015, 0.019, 0.01], undefined, 0.88, (c, _, y) => {
      const warmth = Math.max(0, -y / 0.019);
      c.r += 0.162 * warmth;
      c.g += 0.064 * warmth;
    });
    if (m.detail) {
      m.ellipsoid(eye, shine, [-0.004, 0.007, 0.0093], [0.0046, 0.0049, 0.0017]);
      m.ellipsoid(eye, shine, [0.005, -0.005, 0.0094], [0.002, 0.002, 0.001]);
    }
  }
}

function sprout(m: Model, pet: Group) {
  m.ellipsoid(
    pet,
    "#66e6ac",
    [0, -0.006, 0],
    [0.099, 0.085, 0.088],
    undefined,
    0.89,
    (c, x, y, z) => {
      c.r += 0.19 * Math.max(0, y / 0.085);
      c.b += 0.12 * Math.max(0, -y / 0.085);
      if (z > 0) {
        // Pale belly fades into the mint body without an extra shell.
        const patch = Math.exp(-((x / 0.058) ** 2 + ((y + 0.057) / 0.028) ** 2));
        c.r += 0.46 * patch;
        c.g += 0.16 * patch;
      }
    },
  );
  for (const s of sides) {
    const leaf = m.group(pet, [0, 0.068, 0], [0, s * 0.14, s * -0.9]);
    const green = s === 1 ? "#159858" : "#80d639";
    m.shell(leaf, green, m.detail ? 24 : 10, m.detail ? 20 : 6, (angle, t, c) => {
      const r = Math.sin(Math.PI * t) ** 0.72;
      const x = Math.sin(angle) * r;
      c.multiplyScalar(0.74 + 0.38 * t + s * x * 0.14);
      return [x * 0.035 - s * 0.02 * t * t, 0.122 * t, 0.016 * r * Math.cos(angle) + 0.007 * x * x];
    });
    if (m.detail) {
      m.tube(
        leaf,
        "#c7ef82",
        [
          [0, 0.014, 0.008],
          [-s * 0.003, 0.049, 0.015],
          [-s * 0.009, 0.081, 0.014],
          [-s * 0.014, 0.103, 0.009],
        ],
        0.0018,
      );
    }
    m.ellipsoid(
      pet,
      "#25b281",
      [s * 0.045, -0.082, 0.016],
      [0.029, 0.023, 0.038],
      [0.15, s * 0.22, 0],
      0.79,
    );
    const waving = s === 1;
    m.ellipsoid(
      pet,
      "#8cf3c6",
      [s * 0.09, waving ? 0 : -0.023, 0.006],
      [0.018, 0.035, 0.023],
      [0, 0, waving ? -0.51 : -0.65],
    );
    m.ellipsoid(
      pet,
      "#ff858a",
      [s * 0.064, -0.016, 0.069],
      [0.014, 0.007, 0.003],
      [0.08, s * 0.65, 0],
    );
  }
  petEyes(m, pet, true);
  m.loft(pet, "#51233a", [
    [-0.034, 0.003, 0.002, 0, 0.084],
    [-0.031, 0.012, 0.003, 0, 0.085],
    [-0.022, 0.019, 0.004, 0, 0.087],
    [-0.013, 0.022, 0.003, 0, 0.087],
    [-0.011, 0.017, 0.002, 0, 0.087],
  ]);
  m.ellipsoid(pet, "#ff777f", [0, -0.027, 0.09], [0.011, 0.005, 0.002], [0.2, 0, 0]);
}

function ear(m: Model, pet: Group, side: number, cat: boolean, fur: string) {
  const part = m.group(pet, [side * 0.064, 0.065, -0.002], [0, side * 0.17, -side * 0.34]);
  // One continuous folded shell. A recessed centre keeps the rim in front of the pink lining.
  m.shell(part, fur, m.detail ? 32 : 10, m.detail ? 24 : 8, (angle, t, c) => {
    const r = Math.sin(t * Math.PI) ** (cat ? 0.69 : 0.48) * (1.37 - 0.87 * t);
    const u = Math.cos(angle);
    const inset =
      Math.min(1, Math.max(0, (u - 0.69) * 7)) * Math.min(1, Math.max(0, (0.93 - t) * 15));
    c.g += (0.27 - c.g) * inset;
    c.b += (0.22 - c.b) * inset;
    c.multiplyScalar(0.58 + 0.57 * t);
    return [
      0.044 * r * Math.sin(angle),
      t * (cat ? 0.093 : 0.103) - 0.024,
      0.029 * r * (u - 0.255 * inset),
    ];
  });
}

function furHead(m: Model, pet: Group, cat: boolean, fur: string) {
  const rounded = (n: number) => Math.sign(n) * Math.abs(n) ** 0.83;
  m.shell(pet, fur, m.detail ? 64 : 12, m.detail ? 36 : 7, (angle, t, c) => {
    const lat = (t - 0.5) * Math.PI;
    const r = rounded(Math.cos(lat));
    const x = rounded(Math.sin(angle)) * r;
    const y = rounded(Math.sin(lat));
    const z = rounded(Math.cos(angle)) * r;
    // Cream cheeks wrap into the chin. The corgi has a tapered white blaze.
    const chin = -0.18 - y - 0.08 * x * x;
    const blaze = cat ? -1 : 0.19 - Math.abs(x) - 0.16 * y;
    const patch = Math.min(1, Math.max(0, 7 * chin, 13 * blaze)) * Math.min(1, Math.max(0, z * 4));
    c.r += (1 - c.r) * patch;
    c.g += (0.92 - c.g) * patch;
    c.b += (0.81 - c.b) * patch;
    return [0.101 * x, 0.018 + 0.082 * y, 0.083 * z];
  });
}

function furball(m: Model, pet: Group, cat: boolean) {
  const fur = cat ? "#ffb450" : "#ec832b";
  const collar = cat ? "#0ba88f" : "#ef455c";
  m.ellipsoid(pet, fur, [0, -0.066, -0.008], [0.066, 0.061, 0.061]);
  m.ellipsoid(pet, collar, [0, -0.059, 0], [0.074, 0.014, 0.067], undefined, 0.77);
  m.ellipsoid(pet, gold, [0, -0.073, 0.066], [0.014, 0.015, 0.01]);
  if (m.detail) {
    m.ellipsoid(pet, ivory, [0, -0.092, 0.028], [0.039, 0.032, 0.028]);
    m.ellipsoid(pet, "#a95818", [0, -0.078, 0.075], [0.002, 0.006, 0.002]);
  }
  furHead(m, pet, cat, fur);
  if (cat) {
    m.tube(
      pet,
      fur,
      [
        [0.038, -0.099, -0.037],
        [0.087, -0.08, -0.057],
        [0.101, -0.044, -0.046],
        [0.094, -0.018, -0.052],
      ],
      0.014,
    );
    m.ellipsoid(pet, ivory, [0.094, -0.018, -0.052], [0.014, 0.018, 0.015], [0, 0, 0.29]);
    if (m.detail) {
      for (const i of [-1, 0, 1]) {
        const stripe = m.group(pet, [i * 0.026, 0.064, 0.07], [0, i * 0.15, -i * 0.13]);
        m.sweep(
          stripe,
          "#c16025",
          [
            [0, 0.035, -0.054],
            [0, 0.014, -0.005],
            [0, 0.006, 0.003],
            [0, i === 0 ? -0.017 : -0.009, 0.011],
          ],
          0.009,
          0.004,
        );
      }
    }
  } else if (m.detail) {
    m.ellipsoid(pet, ivory, [0, -0.072, -0.064], [0.028, 0.025, 0.028]);
  }
  for (const s of sides) {
    ear(m, pet, s, cat, fur);
    const paw = m.group(pet, [s * 0.038, -0.11, 0.034], [0.07, s * 0.18, 0]);
    m.ellipsoid(paw, ivory, [0, 0, 0], [0.027, 0.021, 0.03], undefined, 0.78);
    m.ellipsoid(pet, ivory, [s * 0.016, -0.013, 0.076], [cat ? 0.023 : 0.029, 0.018, 0.016]);
    if (m.detail) {
      m.ellipsoid(pet, fur, [s * 0.062, -0.076, 0.01], [0.017, 0.025, 0.022], [0, 0, s * 0.45]);
      for (const toe of sides) {
        m.ellipsoid(paw, "#fff9ec", [toe * 0.009, 0.002, 0.022], [0.009, 0.012, 0.011]);
      }
      m.ellipsoid(
        pet,
        "#ff9c82",
        [s * 0.065, -0.002, 0.069],
        [0.012, 0.006, 0.002],
        [0.12, s * 0.62, 0],
      );
      m.tube(
        pet,
        "#5c3032",
        [
          [0, -0.011, 0.092],
          [s * 0.009, -0.017, 0.092],
          [s * 0.017, -0.013, 0.092],
        ],
        0.0018,
      );
      if (cat) {
        for (const dy of [-0.007, 0.003]) {
          m.tube(
            pet,
            "#85452b",
            [
              [s * 0.06, dy - 0.006, 0.071],
              [s * 0.084, dy - 0.005, 0.069],
              [s * 0.11, dy * 1.8 - 0.005, 0.065],
            ],
            0.0015,
          );
        }
      } else {
        m.ellipsoid(
          pet,
          "#ffe1ad",
          [s * 0.043, 0.052, 0.075],
          [0.011, 0.006, 0.004],
          [-0.3, s * 0.28, s * -0.22],
        );
      }
    }
  }
  if (!cat) m.ellipsoid(pet, "#ff6773", [0, -0.025, 0.089], [0.009, 0.013, 0.004]);
  petEyes(m, pet, false);
  m.loft(
    pet,
    cat ? { color: "#dc516c", finish: "gloss" } : glass,
    [
      [-0.012, 0.003, 0.002, 0, 0.092],
      [-0.007, 0.012, 0.008, 0, 0.092],
      [0.001, 0.014, 0.008, 0, 0.092],
      [0.005, 0.009, 0.005, 0, 0.091],
    ],
    0.81,
  );
}

function drone(m: Model, pet: Group) {
  m.ellipsoid(pet, "#e1f0ff", [0, 0, 0], [0.093, 0.07, 0.073], undefined, 0.65);
  const rim = { color: "#426794", finish: "metal" } as const;
  if (m.detail) {
    m.ellipsoid(pet, rim, [0, 0, 0.038], [0.086, 0.06, 0.044], undefined, 0.6);
    m.ellipsoid(pet, ink, [0, 0.065, 0], [0.018, 0.013, 0.018]);
  }
  m.ellipsoid(pet, glass, [0, 0, 0.042], [0.083, 0.056, 0.044], undefined, 0.6, (c, _, y) => {
    c.b += 0.08 * Math.max(0, y / 0.056);
  });
  m.tube(
    pet,
    ink,
    [
      [0, 0.055, 0],
      [0, 0.084, 0],
      [0, 0.108, 0],
    ],
    0.006,
  );
  m.ellipsoid(pet, cyan, [0, 0.11, 0], [0.015, 0.015, 0.015]);
  for (const s of sides) {
    const pod = m.group(pet, [s * 0.09, -0.006, 0], [0, (s * Math.PI) / 2, 0]);
    m.ellipsoid(pod, "#2662ab", [0, 0, 0], [0.04, 0.043, 0.023]);
    m.ellipsoid(pet, cyan, [s * 0.034, 0.004, 0.085], [0.009, 0.018, 0.004], undefined, 0.71);
    if (m.detail) {
      m.ellipsoid(pod, cyan, [0, 0, 0.018], [0.026, 0.026, 0.007]);
      m.ellipsoid(pod, ink, [0, 0, 0.021], [0.018, 0.018, 0.006]);
      m.ellipsoid(pet, rim, [s * 0.068, -0.05, -0.007], [0.024, 0.014, 0.031]);
      m.ellipsoid(pet, cyan, [s * 0.068, -0.062, -0.007], [0.018, 0.009, 0.022]);
    }
  }
  if (m.detail) {
    m.tube(
      pet,
      cyan,
      [
        [-0.011, -0.012, 0.086],
        [0, -0.018, 0.086],
        [0.011, -0.012, 0.086],
      ],
      0.002,
    );
  }
}

export function makePet(m: Model, pet: Group, id: string): void {
  switch (id) {
    case "pet-sprout":
      return sprout(m, pet);
    case "pet-cat":
      return furball(m, pet, true);
    case "pet-shiba":
      return furball(m, pet, false);
    case "pet-drone":
      return drone(m, pet);
  }
}
