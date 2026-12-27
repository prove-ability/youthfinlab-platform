import type { EquippedCosmetics } from "@repo/utils/metaverse";
import type { Group } from "three";
import type { Model } from "./model";

const mint = { color: "#61ffdd", finish: "light" } as const;
const alloy = { color: "#82a8ca", finish: "metal" } as const;
const ink = "#152846";
const shell = "#e1f0ff";

function housingAndBezel(m: Model, head: Group) {
  if (!m.detail) {
    // Two rounded forms preserve the visor silhouette at map scale.
    m.ellipsoid(head, shell, [0, 0.214, -0.026], [0.234, 0.204, 0.192], undefined, 0.67);
    m.ellipsoid(head, "#315577", [0, 0.195, 0.11], [0.221, 0.16, 0.067], undefined, 0.62);
    return;
  }
  // Cross sections run from back to front. The dome rises above the visor
  // to support the existing hat mounts, while the chin tapers towards the neck.
  const housing = m.group(head, [0, 0.195, 0], [Math.PI / 2, 0, 0]);
  m.loft(
    housing,
    shell,
    [
      [-0.211, 0.075, 0.059, 0, -0.019],
      [-0.207, 0.125, 0.106, 0, -0.019],
      [-0.192, 0.17, 0.145, 0, -0.019],
      [-0.164, 0.201, 0.173, 0, -0.019],
      [-0.119, 0.222, 0.192, 0, -0.019],
      [-0.066, 0.231, 0.202, 0, -0.019],
      [-0.019, 0.234, 0.204, 0, -0.019],
      [0.044, 0.233, 0.201, 0, -0.017],
      [0.081, 0.229, 0.193, 0, -0.013],
      [0.112, 0.22, 0.179, 0, -0.009],
      [0.135, 0.205, 0.161, 0, -0.005],
      [0.15, 0.17, 0.136],
    ],
    0.66,
    (color, x, depth, down) => {
      const chin = Math.max(0, down - 0.05);
      const joint = Math.max(0, 1 - ((Math.abs(x) - 0.23) / 0.04) ** 2 - (depth / 0.1) ** 2);
      color.multiplyScalar(1 - 2.4 * chin - 0.31 * joint);
    },
  );
  // A fine split line between the ceramic shell and the rear service cover.
  m.loft(
    housing,
    "#7994b3",
    [
      [-0.069, 0.231, 0.202, 0, -0.019],
      [-0.065, 0.232, 0.203, 0, -0.019],
    ],
    0.66,
  );
  const port = m.group(head, [0, 0.181, -0.209], [0, Math.PI, 0]);
  m.ellipsoid(port, alloy, [0, 0, 0], [0.068, 0.026, 0.007], undefined, 0.75);
  m.ellipsoid(port, ink, [0, 0, 0.003], [0.061, 0.02, 0.006], undefined, 0.75);
  for (const x of [-0.029, 0, 0.029]) {
    m.ellipsoid(port, { color: "#ffd786", finish: "metal" }, [x, 0, 0.008], [0.008, 0.008, 0.002]);
  }

  // The machined bezel overlaps the shell, with a dark gasket under the glass.
  m.loft(
    housing,
    alloy,
    [
      [0.09, 0.219, 0.161],
      [0.117, 0.224, 0.164],
      [0.133, 0.22, 0.158],
      [0.148, 0.209, 0.148],
      [0.153, 0.198, 0.137],
    ],
    0.62,
  );
  m.loft(
    housing,
    ink,
    [
      [0.137, 0.213, 0.15],
      [0.151, 0.209, 0.145],
      [0.157, 0.193, 0.131],
    ],
    0.62,
  );
}

function visor(m: Model, head: Group) {
  m.ellipsoid(
    head,
    { color: "#07132f", finish: "gloss" },
    [0, 0.195, 0.128],
    [0.205, 0.141, 0.071],
    undefined,
    0.61,
    (color, x, y, z) => {
      if (z < 0) return;
      // A faint cool reflection at the lower lip and light spilling off the LEDs.
      const edge = Math.max(0, -y / 0.141) ** 3;
      const glow = Math.exp(-(((Math.abs(x) - 0.086) / 0.04) ** 2 + ((y + 0.018) / 0.061) ** 2));
      color.g += 0.038 * edge + 0.078 * glow;
      color.b += 0.074 * edge + 0.055 * glow;
    },
  );
}

function earpiece(m: Model, head: Group, side: number) {
  const mount = m.group(head, [side * 0.226, 0.18, -0.002], [0, 0, (-side * Math.PI) / 2]);
  m.loft(mount, ink, [
    [-0.018, 0.069, 0.069],
    [0.004, 0.079, 0.079],
    [0.016, 0.078, 0.078],
    [0.025, 0.068, 0.068],
  ]);
  if (m.detail) {
    m.loft(mount, alloy, [
      [0.018, 0.07, 0.07],
      [0.027, 0.071, 0.071],
      [0.033, 0.063, 0.063],
    ]);
  }
  m.ellipsoid(mount, mint, [0, 0.031, 0], [0.058, 0.009, 0.058]);
  if (m.detail) {
    m.ellipsoid(mount, shell, [0, 0.039, 0], [0.048, 0.011, 0.048]);
    m.ellipsoid(mount, alloy, [0, 0.049, 0], [0.014, 0.002, 0.014]);
  }
}

function antenna(m: Model, head: Group) {
  const mast = m.group(head, [0.104, 0.401, -0.017], [0, 0, -0.42]);
  if (m.detail) {
    m.loft(mast, ink, [
      [-0.011, 0.034, 0.034],
      [0.009, 0.033, 0.033],
      [0.02, 0.021, 0.021],
    ]);
    m.ellipsoid(mast, alloy, [0, 0.022, 0], [0.018, 0.01, 0.018]);
  }
  m.loft(mast, "#315577", [
    [-0.006, 0.011, 0.011],
    [0.062, 0.008, 0.008],
  ]);
  m.ellipsoid(mast, mint, [0, 0.07, 0], [0.031, 0.031, 0.031], undefined, 1, (color, _, y) => {
    color.r += 0.53 * Math.max(0, y / 0.031);
    color.multiplyScalar(1 - 0.66 * Math.max(0, -y / 0.031));
  });
}

export function robot(m: Model, head: Group, eyes: Group, equipped: EquippedCosmetics) {
  housingAndBezel(m, head);
  visor(m, head);
  if (!equipped.hat) antenna(m, head);
  for (const side of [-1, 1]) {
    if (equipped.hat !== "hat-headset") earpiece(m, head, side);
    // Keep both layers on the eyelid pivot and below the sunglasses.
    const led = m.group(eyes, [side * 0.086, 0, 0.197], [0.04, side * 0.092, 0]);
    m.ellipsoid(led, mint, [0, 0, 0], [0.022, 0.042, 0.005], undefined, 0.73, (color, x, y) => {
      const core = Math.max(0, 1 - (x / 0.022) ** 2 - ((y - 0.012) / 0.05) ** 2);
      color.r += 0.58 * core;
      color.b += 0.21 * core;
      color.g -= 0.42 * Math.max(0, -y / 0.042);
    });
    if (m.detail) {
      m.ellipsoid(
        led,
        { color: "#ffffff", finish: "light" },
        [-0.005, 0.023, 0.004],
        [0.007, 0.008, 0.001],
      );
    }
  }
  m.tube(
    head,
    mint,
    [
      [-0.031, 0.128, 0.199],
      [0, 0.113, 0.197],
      [0.031, 0.128, 0.199],
    ],
    0.0048,
  );
  if (m.detail) {
    for (const x of [-0.031, 0.031]) {
      m.ellipsoid(head, mint, [x, 0.128, 0.199], [0.0048, 0.0048, 0.0048]);
    }
  }
}
