// Props specific to the athletic grounds, bridge and terraced campus.
const porcelain = "#fff3cf",
  mint = "#49c4a5",
  blue = "#2069a6",
  dark = "#154666",
  wood = "#ba6c38";
const gold = { color: "#ffbd4c", roughness: 0.31, metalness: 0.44 };
const rail = { color: "#176364", roughness: 0.36, metalness: 0.25 };
const sides = [-1, 1];

function stairs(k) {
  const n = 9;
  for (let j = 0; j < n; j++) {
    const z = 47 - j * 11,
      h = 5 + j * 5;
    k.box(0, h / 2, z, 140, h, 12, "#b79672", 1.5);
    k.box(0, h, z, 142, 3, 12, porcelain, 1.4);
    for (const s of sides) k.box(61 * s, h + 1.55, z, 2, 0.4, 10, "#e1ab65", 0.2);
  }
  for (const s of sides) {
    const x = s * 68;
    for (let j = 0; j < 3; j++) {
      const y = j * 20,
        z = 47 - j * 44;
      k.box(x, y + 12, z, 10, 26, 10, rail, 1.8);
      k.box(x, y + 24, z, 12, 5, 12, gold);
      k.ball(x, y + 28, z, 5, 5, 5, porcelain);
    }
    for (const [extra, radius, color] of [
      [20, 3, rail],
      [7, 1.7, gold],
    ])
      k.rod([x, extra, 50], [x, extra + 42, -43], radius, color);
  }
}
function terrace(k) {
  k.box(0, 15, 0, 178, 34, 25, "#dc9d72", 1);
  for (let r = 0; r < 3; r++)
    for (let j = 0; j < 9; j++)
      k.box(
        -79 + j * 19.72,
        6 + 9 * r,
        12.5,
        19.1,
        8.5,
        2,
        ["#e7ba8b", "#edbf93", "#ddaa77"][(r * 7 + j * 5) % 3],
        0.75,
      );
  k.box(0, 3, 1, 179, 6, 30, "#ca885b", 2);
  k.box(0, 32, 0, 179, 7, 30, porcelain, 2);
  for (let j = 0; j <= 12; j++) {
    const x = -84 + j * 14;
    k.box(x, 45, 0, j % 6 === 0 ? 7 : 3, 21, 5, rail);
    if (j % 6 === 0) {
      k.box(x, 55, 0, 9, 6, 9, gold);
      k.ball(x, 60, 0, 4, 4, 4, porcelain);
    }
  }
  k.box(0, 53, 0, 179, 5, 6, rail);
  k.box(0, 39, 0, 178, 3, 5, rail);
}
function stands(k) {
  k.box(0, 4, 0, 168, 8, 54, "#459c91", 3);
  for (let j = 0; j < 2; j++) {
    const y = 10 + j * 11,
      z = 8 - j * 23;
    k.box(0, y - 3, z, 162, 6, 25, "#e7e6c4", 2);
    for (let i = -4; i <= 4; i++) {
      const color = [mint, porcelain, "#ffb644"][Math.floor((i + 4) / 3)];
      k.box(16 * i, y + 4, z, 15, 6, 17, color, 2.8);
      k.box(16 * i, y + 11, z - 8, 15, 17, 4, color, 2).rotation.x = -0.16;
    }
  }
  for (const x of [-77, 77]) {
    k.box(x, 31, -20, 6, 61, 6, dark);
    k.box(x, 51, -9, 6, 4, 36, dark).rotation.x = 0.16;
  }
  k.box(0, 55, -8, 177, 6, 46, blue, 3).rotation.x = 0.15;
  for (let i = -5; i <= 5; i++)
    k.box(i * 16, 56, -8, 15.8, 7, 46, i % 2 ? "#59b4de" : "#88d6ec", 2.5).rotation.x = 0.15;
  k.box(0, 51, 15, 176, 4, 4, porcelain);
}
function bridge(k) {
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 13,
      h = 10 - 0.0019 * x * x;
    k.box(x, h, 0, 12.6, 7, 109, i % 2 ? "#edac69" : "#dfa15b", 1.6).rotation.z = -0.0038 * x;
    for (const s of sides) k.cyl(x, h + 3.5, 39 * s, 1.4, 1.4, 1, "#975d38");
  }
  for (const s of sides) {
    const pts = [];
    for (let i = -2; i <= 2; i++) {
      const x = i * 39,
        h = 10 - 0.0019 * x * x,
        z = 50 * s;
      k.cyl(x, h + 7, z, 4, 4, 30, wood);
      k.cyl(x, h + 21, z, 4.8, 4.8, 5, gold);
      pts.push([x, h + 17, z]);
    }
    k.tube(pts, 3, wood);
  }
}
function goal(k) {
  const net = "#ecfaff";
  for (const s of sides) {
    const z = s * 54;
    k.rod([13, 0, z], [13, 39, z], 2.3, porcelain);
    k.rod([13, 39, z], [-12, 0, z], 1.8, porcelain);
    k.rod([-13, 1, z], [13, 1, z], 2.1, porcelain);
  }
  for (const z of [-45, -36, -27, -18, -9, 0, 9, 18, 27, 36, 45])
    k.rod([13, 39, z], [-12, 0, z], 0.6, net);
  for (let j = 0; j <= 5; j++)
    k.rod(
      [13 - j * 5, 39 - j * 7.8, -54],
      [13 - j * 5, 39 - j * 7.8, 54],
      j === 0 ? 2.3 : 0.65,
      net,
    );
  k.root.rotation.y = -0.25;
}
function hoop(k) {
  k.box(0, 9, -9, 17, 18, 17, dark);
  k.box(0, 31, -9, 6, 56, 6, porcelain);
  k.box(0, 54, 0, 51, 35, 5, "#f4efe5");
  k.box(0, 54, 3, 47, 31, 2, blue);
  k.box(0, 54, 4, 44, 28, 2, porcelain);
  k.box(0, 49, 5, 19, 13, 1, "#e67a41");
  k.box(0, 49, 6, 16, 10, 1, porcelain);
  k.ring(0, 44, 16, 10, 1.8, "#fc5d37").rotation.x = Math.PI / 2;
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5;
    for (const s of sides)
      k.rod(
        [10 * Math.sin(a), 43, 16 + 10 * Math.cos(a)],
        [6 * Math.sin(a + s), 30, 16 + 6 * Math.cos(a + s)],
        0.53,
        "#fffef7",
      );
  }
}
function sportLight(k) {
  k.box(0, 7, 0, 16, 14, 16, dark);
  k.cyl(0, 50, 0, 2.5, 4, 92, porcelain);
  k.box(0, 91, 0, 54, 28, 7, dark, 3).rotation.x = -0.15;
  for (const x of [-18, -6, 6, 18])
    for (const y of [-6, 6]) {
      k.box(x, 91 + y, 4, 11, 11, 3, gold);
      k.ball(x, 91 + y, 6, 4.7, 4.7, 2, {
        color: "#fff4cc",
        emissive: "#ffe7a3",
        emissiveIntensity: 0.67,
      });
    }
}
function flag(k) {
  k.cyl(0, 4, 0, 7, 9, 8, rail);
  k.cyl(0, 33, 0, 1.9, 2, 66, porcelain);
  k.ball(0, 67, 0, 3.5, 3.5, 3.5, gold);
  const flag = new k.THREE.Shape();
  flag.moveTo(0, 0);
  flag.lineTo(27, -9);
  flag.lineTo(0, -18);
  flag.closePath();
  k.mesh(
    new k.THREE.ExtrudeGeometry(flag, {
      depth: 1,
      bevelThickness: 1,
      bevelSize: 1,
      bevelSegments: 2,
    }),
    "#ff6348",
    3,
    62,
    0,
  );
}
function ball(k) {
  const g = new k.THREE.IcosahedronGeometry(10, 0);
  k.ball(0, 10, 0, 10, 10, 10, porcelain);
  const p = g.getAttribute("position"),
    seen = new Set();
  for (let i = 0; i < p.count; i++) {
    const v = new k.THREE.Vector3().fromBufferAttribute(p, i);
    if (seen.has(v.toArray().join())) continue;
    seen.add(v.toArray().join());
    const patch = k.cyl(v.x, v.y + 10, v.z, 3.2, 4, 0.7, dark, 5);
    patch.quaternion.setFromUnitVectors(new k.THREE.Vector3(0, 1, 0), v.normalize());
  }
}
export const sportModels = { stairs, terrace, stands, bridge, goal, hoop, sportLight, flag, ball };
