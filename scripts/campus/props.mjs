// Landscaping models share a ground origin. +Y is up, +Z faces the path.
const TAU = Math.PI * 2;
const both = [-1, 1];
const evergreen = "#124c47";
const iron = { color: "#13443f", roughness: 0.45, metalness: 0.3 };
const brass = { color: "#e89a36", roughness: 0.32, metalness: 0.47 };
const gilt = { color: "#ffca58", roughness: 0.31, metalness: 0.38 };
const porcelain = { color: "#fff1d1", roughness: 0.48 };

function polar(a, r, y) {
  return [Math.sin(a) * r, y, Math.cos(a) * r];
}

function rim(k, y, r, thickness, color) {
  k.ring(0, y, 0, r, thickness, color).rotation.x = -Math.PI / 2;
}

// A closed meridian seam and painted vertex colours keep the foliage smooth
// through the transition from the cool underside to the sunlit crown.
function surface(k, bottom, top, around, rows, sample, roughness = 0.82) {
  const T = k.THREE;
  const positions = [],
    colors = [],
    uv = [],
    faces = [];
  const low = new T.Color(bottom),
    high = new T.Color(top),
    tint = new T.Color();
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < around; i++) {
      const t = j / rows,
        a = (i * TAU) / around;
      const [x, y, z, value] = sample(a, t);
      positions.push(x, y, z);
      uv.push(i / around, t);
      tint.lerpColors(low, high, Math.max(0, Math.min(1, value)));
      colors.push(tint.r, tint.g, tint.b);
      if (j === 0) continue;
      const l = (j - 1) * around + i;
      const r = (j - 1) * around + ((i + 1) % around);
      faces.push(l, r, l + around, r, r + around, l + around);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return k.mesh(geo, { color: "#ffffff", vertexColors: true, roughness });
}

// Tapered, folded leaves with a light ridge along the midrib.
function blade(k, length, width, angle, top, bottom = "#188653", curl = 0.14) {
  const leaf = surface(k, bottom, top, 12, 10, (a, t) => {
    const f = Math.sin(t * Math.PI) ** 0.83;
    const x = Math.sin(a);
    return [
      x * width * f,
      length * t,
      length * curl * t * t + width * f * (0.42 * Math.cos(a) - 0.29 * Math.abs(x)),
      0.09 + 0.82 * t + 0.28 * Math.max(0, 1 - Math.abs(x) * 3),
    ];
  });
  leaf.rotation.z = angle;
}

function foliage(k, scale = 1) {
  k.root.scale.setScalar(scale);
  blade(k, 11, 3.7, 0.75, "#b4e64f");
  blade(k, 9, 3.2, -0.58, "#7fdb5f");
  blade(k, 7, 2.8, -1.28, "#e4ee70");
}

// Flower faces are tilted towards the camera so the petals remain distinct
// alongside the darker boughs even at the size of a map icon.
function flower(k, x, y, z, r, color, tilt = -0.78, yaw = 0) {
  const bud = k.group(x, y, z);
  bud.root.rotation.set(tilt, yaw, 0.28 * Math.sin(x + y));
  bud.root.scale.setScalar(r);
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    const petal = bud.ball(0.55 * Math.sin(a), 0.55 * Math.cos(a), 0.06, 0.345, 0.5, 0.215, color);
    petal.rotation.z = -a;
  }
  bud.ball(0, 0, 0.23, 0.32, 0.32, 0.25, "#ffc038");
  bud.ball(-0.065, 0.07, 0.41, 0.14, 0.14, 0.1, "#fff493");
}

function trunk(k, cherry) {
  const bark = cherry ? "#773d43" : "#92482b";
  const highlight = cherry ? "#ae5c51" : "#c5743a";
  surface(k, bark, highlight, 28, 16, (a, t) => {
    const r = 5.8 + 2 * (1 - t) + 6 * (1 - t) ** 8;
    const groove = 0.65 * Math.sin(7 * a + 3 * t) + 0.46 * Math.sin(3 * a - t);
    const [x, y, z] = polar(a, r + groove, 75 * t);
    return [x - 4 * Math.sin(t * 5), y, z, 0.21 + 0.26 * groove + 0.21 * t];
  });
  for (const s of both) {
    k.tube(
      [
        [-3, 24, 0],
        [s * 8, 40, -1],
        [s * 23, 54, -4],
        [s * 28, 76, -5],
      ],
      4.7,
      bark,
    );
    k.tube(
      [
        [s * 15, 48, -3],
        [s * 30, 56, 2],
        [s * 39, 70, 9],
      ],
      2.8,
      highlight,
    );
    k.tube(
      [
        [0, 42, 0],
        [s * 8, 53, 9],
        [s * 12, 72, 17],
      ],
      3.4,
      highlight,
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    const root = k.group(...polar(a, 10, 2));
    root.root.rotation.y = a;
    root.ball(0, 0, 0, 3.7, 3.2, 8, bark).rotation.x = 0.22;
  }
  for (const s of both) {
    const tuft = k.group(s * 13, 0, 6);
    tuft.root.rotation.set(-0.12, s * 0.65, 0);
    foliage(tuft, s === 1 ? 1 : 0.77);
  }
}

const oakPalette = [
  ["#075949", "#3ea765"],
  ["#127052", "#62c958"],
  ["#288444", "#99d840"],
  ["#498b32", "#cbef60"],
];
const blossomPalette = [
  ["#c33474", "#fa82a1"],
  ["#dc4074", "#ff9e9c"],
  ["#ed6589", "#ffb69f"],
  ["#ff8e9e", "#ffdcc4"],
];

function puff(k, x, y, z, rx, ry, rz, [shade, light], phase) {
  const bough = k.group(x, y, z);
  surface(bough, shade, light, 36, 20, (a, t) => {
    const lat = (t - 0.5) * Math.PI;
    const horizontal = Math.cos(lat),
      vertical = Math.sin(lat);
    // Stagger bulges around each crown; keep both poles continuous.
    const lobes =
      0.072 * Math.cos(5 * a + phase + 2 * lat) + 0.04 * Math.sin(8 * a - phase - 2 * lat);
    const r = horizontal ** 0.85 * (1 + lobes + 0.035 * Math.cos(6 * lat + phase));
    const v =
      vertical + horizontal * (0.067 * Math.sin(4 * a + phase) + 0.04 * Math.cos(7 * a - 3 * lat));
    return [
      rx * r * Math.sin(a),
      ry * v,
      rz * r * Math.cos(a),
      0.39 + 0.53 * v + lobes * 0.8 * horizontal - 0.08 * r * Math.sin(a),
    ];
  });
  return bough;
}

// Work in the orthographic studio's image plane, then anchor each sprig
// to the nearest visible surface. Sample the bare canopy before adding buds.
function canopy(k) {
  const T = k.THREE;
  const forward = new T.Vector3(0, 0.616, 0.788).normalize();
  const caster = new T.Raycaster();
  const branches = [];
  k.root.updateMatrixWorld();
  k.root.traverse((mesh) => {
    if (mesh.isMesh) branches.push(mesh);
  });
  return (x, height, angle = 0) => {
    const start = new T.Vector3(x, height * forward.z, -height * forward.y);
    caster.set(start.addScaledVector(forward, 250), forward.clone().negate());
    const [hit] = caster.intersectObjects(branches, false);
    if (!hit) throw new Error(`No foliage at ${x},${height}`);
    const normal = hit.face.normal.transformDirection(hit.object.matrixWorld).lerp(forward, 0.45);
    const sprig = k.group(...hit.point.toArray());
    sprig.root.lookAt(hit.point.add(normal));
    sprig.root.rotateZ(angle);
    return sprig;
  };
}

function broadleaf(k, cherry) {
  trunk(k, cherry);
  const palette = cherry ? blossomPalette : oakPalette;
  // Open up the cherry canopy and keep the oak taller and more compact.
  const spread = cherry ? 1.18 : 1;
  const height = cherry ? 0.95 : 1;
  const crowns = [
    [-28, 73, -13, 22, 21, 22, 0],
    [24, 76, -15, 25, 24, 22, 0],
    [-33, 75, 8, 19, 18, 22, 1],
    [32, 74, 8, 20, 19, 20, 1],
    [-14, 73, 20, 23, 21, 20, 0],
    [17, 71, 23, 18, 17, 19, 0],
    [0, 92, -20, 29, 23, 22, 2],
    [23, 94, 2, 21, 22, 24, 2],
    [-22, 95, 5, 23, 23, 23, 2],
    [5, 90, 23, 22, 18, 19, 1],
    [-3, 110, 1, 24, 20, 23, 3],
  ];
  for (const [i, [x, y, z, rx, ry, rz, tone]] of crowns.entries()) {
    puff(k, x * spread, y * height, z, rx, ry, rz, palette[tone], i * 2.4);
  }
  const at = canopy(k);
  const sprays = [
    [-34, 52],
    [-10, 38],
    [20, 42],
    [39, 55],
    [-28, 69],
    [3, 58],
    [24, 79],
    [4, 84],
    [-13, 98],
  ];
  for (const [i, [x, y]] of sprays.entries()) {
    const u = x * spread,
      v = y * height;
    const angle = i * 2.4;
    const size = 0.85 + 0.15 * Math.sin(i * 7.1);
    if (cherry) {
      flower(at(u, v, angle), 0, 0, 0.56, 6.5 * size, i % 2 ? "#fff1e0" : "#ffdbed", 0);
      const beside = at(u + 8 * Math.cos(angle), v + 8 * Math.sin(angle), -angle);
      if (i % 3 === 1) beside.ball(0, 0, 0, 2.5, 2.5, 2.5, "#ffdacc");
      else flower(beside, 0, 0, 0.3, 3.9 * size, "#ff95ac", 0);
    } else {
      foliage(at(u, v, angle), size);
    }
  }
}

function pine(k) {
  k.cyl(0, 37, 0, 4, 9, 74, "#8f4c31");
  for (const side of both) {
    const tuft = k.group(side * 10, 0, 5);
    tuft.root.rotation.y = side * 0.7;
    foliage(tuft, 0.84);
  }
  const levels = [
    [29, 62, 40, "#064b42", "#1c9661"],
    [54, 58, 34, "#075848", "#35ac65"],
    [77, 55, 28, "#0c7554", "#63c85f"],
    [99, 46, 21, "#258554", "#a7de60"],
  ];
  for (const [i, [base, h, r, shade, tip]] of levels.entries()) {
    surface(k, shade, tip, 72, 32, (angle, t) => {
      const n = 8 - i;
      const flute = Math.cos(angle * n + i * 1.81 + 0.8 * t);
      const flare = Math.min(1, t / 0.16);
      const radial =
        r *
        Math.sin((flare * Math.PI) / 2) ** 0.65 *
        (1 - (0.91 * Math.max(0, t - 0.16)) / 0.84) ** 1.43;
      const radius = radial * (1 + 0.066 * flute) * Math.min(1, (1 - t) * 25);
      const y =
        base +
        h * t -
        (3.3 * flute + 1.8 * Math.sin(3 * angle)) * Math.sin(t * Math.PI) ** 0.54 * (1 - t);
      return [
        ...polar(angle, radius, y),
        0.18 + t * 0.72 + flute * 0.13 + Math.sin(t * Math.PI * 2) * 0.14,
      ];
    });
  }
  const at = canopy(k);
  for (const [x, y, a] of [
    [-19, 23, 0.2],
    [12, 17, -0.2],
    [21, 44, -0.44],
    [-9, 51, -0.17],
    [-14, 65, 0.32],
    [7, 83, -0.45],
  ]) {
    const buds = at(x, y, a);
    blade(buds, 9, 2.5, 0.53, "#9ee27c");
    blade(buds, 7, 2.2, -0.53, "#a2df76");
  }
}

function hedge(k) {
  const bushes = [
    [-29, 11, -2, 15, 11, 13, 1],
    [-12, 14, 3, 16, 14, 15, 2],
    [3, 12, -3, 17, 12, 14, 1],
    [20, 14, 1, 15, 14, 15, 2],
    [33, 10, 0, 12, 10, 12, 1],
  ];
  for (const [i, [x, y, z, rx, ry, rz, tone]] of bushes.entries()) {
    puff(k, x, y, z, rx, ry, rz, oakPalette[tone], i);
  }
  const at = canopy(k);
  for (const [i, [x, y]] of [
    [-30, 13],
    [-12, 8],
    [3, 16],
    [18, 11],
    [33, 8],
  ].entries()) {
    foliage(at(x - 5, y - 5, i * 1.9), 0.71);
    flower(
      at(x, y),
      0,
      0,
      0.36,
      5.4,
      ["#ff8072", "#ffda4d", "#fff6dc", "#ff7567", "#ffcf37"][i],
      0,
    );
  }
  flower(at(-20, 16), 0, 0, 0.36, 3.8, "#fff7e7", 0);
  flower(at(10, 18), 0, 0, 0.36, 4.1, "#ff90a4", 0);
}

function planter(k) {
  k.cyl(0, 2, 0, 19, 18, 4, evergreen);
  k.cyl(0, 9, 0, 24, 19, 12, porcelain);
  rim(k, 6, 20.5, 1.1, brass);
  rim(k, 15, 23.3, 2.2, porcelain);
  k.ball(0, 16, 0, 21.8, 8, 21.8, "#20734c");
  for (let i = 0; i < 14; i++) {
    const plant = k.group(0, 15, 0);
    plant.root.rotation.y = (i * TAU) / 14;
    const leaf = plant.group(0, 0, 9);
    leaf.root.rotation.x = i % 2 === 0 ? 0.62 : 0.91;
    blade(leaf, i % 2 === 0 ? 21 : 17, 6, 0, i % 2 ? "#7bc842" : "#58cf87", evergreen);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    flower(
      k,
      ...polar(a, 15, i % 2 ? 29 : 27),
      6.4,
      i % 2 ? "#fffef1" : "#dbf9ff",
      -1.04,
      0.55 * Math.sin(a),
    );
  }
  flower(k, 0, 33, 1, 7.4, "#fffef7", -1.08);
}

function bench(k) {
  const wood = ["#d07a3a", "#e09a56", "#be6735"];
  for (const side of both) {
    const x = side * 37;
    for (const d of both) {
      k.box(x, 1.3, d * 11, 7, 2.6, 8, iron, 1.1);
      k.rod([x, 2, d * 11], [x, 15, d * 8], 2.5, iron);
      k.cyl(x, 4, d * 10.5, 2.9, 3, 1.3, brass, 16);
    }
    k.box(x, 14, 0, 6, 4, 29, iron);
    k.tube(
      [
        [x, 10, -9],
        [x, 18, -13],
        [x, 29, -15],
        [x, 37.5, -16],
      ],
      2.2,
      iron,
    );
    k.tube(
      [
        [x, 16, 10],
        [x, 24, 11],
        [x, 26, 6],
        [x, 26, -5],
        [x, 22, -10],
      ],
      2,
      iron,
    );
    k.box(x, 28.5, 1, 6, 2.5, 19, wood[1], 0.9);
  }
  k.rod([-37, 9, -7], [37, 9, -7], 1.6, iron);
  for (let i = 0; i < 3; i++) {
    k.box(0, 17, 9 * (i - 1), 94, 4, 8, wood[i], 1);
    const plank = k.group(0, 23 + 7 * i, -10 - 1.5 * i);
    plank.root.rotation.x = -0.2;
    plank.box(0, 0, 0, 94, 6.4, 3.5, wood[i], 1);
    for (const s of both) plank.ball(s * 37, 0, 1.7, 1.1, 1.1, 0.65, brass);
  }
}

function lamp(k) {
  k.cyl(0, 2, 0, 9, 10, 4, iron);
  k.cyl(0, 7, 0, 5, 8, 8, evergreen);
  k.cyl(0, 14, 0, 4, 5.5, 8, iron);
  k.cyl(0, 38, 0, 2.6, 3.5, 45, evergreen);
  rim(k, 5, 7.4, 1, brass);
  rim(k, 17, 4, 0.97, brass);
  rim(k, 56, 2.9, 1, brass);
  k.ball(0, 60, 0, 5, 5, 5, iron);
  const lantern = k.group(0, 62, 0);
  lantern.root.rotation.y = Math.PI / 6;
  lantern.cyl(0, 2, 0, 10.5, 4.2, 4, iron, 6);
  lantern.cyl(0, 4, 0, 10.7, 10.7, 1.7, brass, 6);
  lantern.cyl(
    0,
    13.5,
    0,
    12,
    9,
    18,
    {
      color: "#ffdc83",
      emissive: "#ffcb5b",
      emissiveIntensity: 0.72,
      roughness: 0.26,
    },
    6,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    lantern.rod(polar(a, 9, 4), polar(a, 12.4, 22), 1.07, iron);
  }
  lantern.cyl(0, 22, 0, 14.5, 13, 2, brass, 6);
  lantern.cyl(0, 24, 0, 10, 15, 3, iron, 6);
  lantern.cyl(0, 27.4, 0, 3, 10.4, 4, evergreen, 6);
  lantern.ball(0, 31, 0, 3, 3, 3, gilt);
}

function medallion(k) {
  const coin = k.group(0, 87, 0);
  coin.root.rotation.set(-0.59, -0.16, -0.09);
  const edge = coin.cyl(0, 0, 0, 23, 23, 7, brass, 64);
  edge.rotation.x = Math.PI / 2;
  coin.ring(0, 0, 3.4, 21.3, 2.1, gilt);
  coin.ring(0, 0, 3.5, 18.4, 0.8, "#d17a19");
  const star = new k.THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 7 : 14;
    const x = -Math.sin(a) * r,
      y = Math.cos(a) * r;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  const geo = new k.THREE.ExtrudeGeometry(star, {
    depth: 2.2,
    bevelThickness: 1.1,
    bevelSize: 1.2,
    bevelSegments: 3,
  });
  coin.mesh(geo, { color: "#fff29d", roughness: 0.3, metalness: 0.25 }, 0, 0, 4.4);
  for (let i = 0; i < 32; i++) {
    const a = (i * TAU) / 32;
    const notch = coin.box(23 * Math.sin(a), 23 * Math.cos(a), 0, 1.6, 1.15, 5, gilt, 0.48);
    notch.rotation.z = -a;
  }
}

function pool(k, radius, height) {
  // Cross two trains of ripples. Their crests pick up the bright reflections
  // while a deeper turquoise band at the wall suggests the submerged rim.
  surface(
    k,
    "#0796ba",
    "#a6fff1",
    128,
    44,
    (a, t) => {
      const [x, y, z] = polar(a, radius * (1 - t), height);
      const wave =
        Math.sin(0.47 * x + 1.5 * Math.cos(0.22 * z)) +
        Math.cos(0.41 * z + 0.8 * Math.sin(0.21 * x));
      const glint = Math.max(0, wave - 0.96) ** 2;
      return [x, y + 0.18 * wave, z, 0.15 + 0.42 * Math.sin(Math.PI * t) + 0.36 * glint];
    },
    0.24,
  );
}

function fountain(k) {
  const jade = "#2bb39b";
  const water = { color: "#5edfea", roughness: 0.2 };
  const foam = { color: "#e0ffff", roughness: 0.25 };
  k.cyl(0, 3, 0, 94, 96, 6, porcelain, 96);
  k.cyl(0, 9, 0, 90, 88, 8, jade, 96);
  rim(k, 7, 89, 1.3, brass);
  k.cyl(0, 13, 0, 91, 91, 3, porcelain, 96);
  rim(k, 16, 87, 5, porcelain);
  rim(k, 16.5, 81.4, 1.45, gilt);
  pool(k, 80.5, 16);
  rim(k, 16, 76, 0.9, "#1dbfc7");
  rim(k, 16, 37, 0.75, "#9af4f5");
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20;
    const tile = k.box(...polar(a, 89.6, 10), 6, 4, 2.2, porcelain, 0.75);
    tile.rotation.y = a;
  }
  // Pedestal and the raised spill bowl.
  k.cyl(0, 21, 0, 21, 29, 10, porcelain);
  rim(k, 25, 21, 2, brass);
  k.cyl(0, 33, 0, 15, 19, 15, jade);
  k.cyl(0, 42, 0, 37, 16, 11, porcelain, 64);
  rim(k, 44, 31, 1.8, gilt);
  rim(k, 48, 36, 3.5, porcelain);
  pool(k, 34, 49);
  k.cyl(0, 52, 0, 9, 14, 7, jade);
  rim(k, 55, 9, 1.5, gilt);
  // Offset the six jets from the centreline to leave the coin visible.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * TAU) / 6;
    const fall = k.group(0, 0, 0);
    fall.root.rotation.y = a;
    const arc = [
      [0, 49, 28],
      [0, 55, 39],
      [0, 52, 51],
      [0, 39, 61],
      [0, 16, 68],
    ];
    fall.tube(arc, 2.35, water);
    fall.tube(
      arc.map(([x, y, z]) => [x - 1.35, y + 1.65, z + 0.8]),
      0.68,
      foam,
    );
    fall.ball(0, 16.5, 68, 5, 2.4, 5, foam);
    const ripple = fall.ring(0, 16.5, 68, 8, 0.83, foam);
    ripple.rotation.x = Math.PI / 2;
    for (const s of both) {
      fall.ball(5 * s, 20, 66 + s * 2, 1.8, 2, 1.7, foam);
      fall.ball(s * 4, 32 + s * 5, 63, 1.45, 2.6, 1.45, water);
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    k.ball(...polar(a, 13, 58 + 3 * Math.sin(2 * a)), 2.4, 3.3, 2.4, water);
  }
  medallion(k);
}

export function buildProp(k, id) {
  switch (id) {
    case "oak":
      return broadleaf(k, false);
    case "sakura":
      return broadleaf(k, true);
    case "pine":
      return pine(k);
    case "hedge":
      return hedge(k);
    case "bench":
      return bench(k);
    case "lamp":
      return lamp(k);
    case "fountain":
      return fountain(k);
    case "planter":
      return planter(k);
    default:
      throw new Error(`Unknown campus prop ${id}`);
  }
}
