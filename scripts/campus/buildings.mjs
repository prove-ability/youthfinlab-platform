// At the campus scale 1 unit is roughly one map pixel. Widths include the eaves.
const ivory = "#fff4d5";
const white = "#fffcf1";
const honey = "#ffbb45";
const gold = { color: "#ffbd40", roughness: 0.31, metalness: 0.38 };
const frame = "#244055";
const wood = "#945335";
const sides = [-1, 1];

function disc(k, x, y, z, r, depth, color) {
  k.cyl(x, y, z, r, r, depth, color, 48).rotation.x = Math.PI / 2;
}

// Rounded arch with a flat threshold, extruded toward the street.
function arch(k, x, y, z, width, height, depth, color) {
  const r = width / 2;
  const s = new k.THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.absarc(0, height - r, r, 0, Math.PI);
  s.closePath();
  const shape = new k.THREE.ExtrudeGeometry(s, {
    depth,
    bevelSize: 1,
    bevelThickness: 1,
    bevelSegments: 3,
    curveSegments: 16,
  });
  k.mesh(shape, color, x, y, z);
}

// A colour gradient across the pane reads as reflected sky, even at minimap scale.
function glass(k, x, y, z, w, h, deep = "#176383") {
  const pane = new k.THREE.PlaneGeometry(w, h);
  const sky = new k.THREE.Color("#71e1e6");
  const shade = new k.THREE.Color(deep);
  pane.setAttribute(
    "color",
    new k.THREE.Float32BufferAttribute([...sky, ...sky, ...shade, ...shade], 3),
  );
  k.mesh(pane, { vertexColors: true, roughness: 0.21, metalness: 0.09 }, x, y, z);
  const shine = { color: "#e5ffff", transparent: true, opacity: 0.54, depthWrite: false };
  k.box(x - w * 0.19, y + h * 0.07, z + 0.3, 3.7, h * 0.55, 0.4, shine, 0.15).rotation.z = -0.45;
  k.box(x - w * 0.05, y + h * 0.12, z + 0.3, 1.6, h * 0.41, 0.4, shine, 0.15).rotation.z = -0.45;
}

function windowBay(k, x, y, z, w, h, trim = ivory) {
  k.box(x, y, z, w + 8, h + 9, 7, trim, 3);
  k.box(x, y, z + 3, w + 2, h + 3, 4, frame, 1.8);
  glass(k, x, y, z + 5.2, w - 2, h - 1);
  k.box(x, y, z + 6, 3.2, h + 1, 3, trim, 1);
  k.box(x, y + h * 0.16, z + 6, w, 3.2, 3, trim, 1);
  k.box(x, y - h / 2 - 3, z + 4, w + 13, 6, 13, trim, 2.3);
}

function door(k, z, trim, paint, inset = frame) {
  const d = k.group(0, 11, z);
  arch(d, 0, 0, 0, 58, 78, 6, trim);
  arch(d, 0, 0, 5, 48, 72, 3, inset);
  disc(d, 0, 48, 9, 21, 2, "#6cd5df");
  for (const side of sides) {
    d.rod([0, 50, 10], [side * 15, 63, 10], 1.7, paint);
    const x = side * 11.5;
    d.box(x, 25, 11, 22, 51, 5, paint, 2);
    d.box(x, 31, 14, 16, 32, 2, inset, 1);
    glass(d, x, 31, 15.2, 13, 29);
    d.box(x, 8, 14, 16, 8, 2, inset, 1);
    d.box(side * 4, 24, 17, 2.6, 11, 3.5, gold, 1.2);
  }
  d.box(0, 51, 12, 49, 4, 5, paint, 1.6);
  d.box(0, 60, 11, 3.3, 20, 3, paint, 1.2);
}

function plinth(k, trim, z = 0) {
  k.box(0, 3, z, 262, 6, 124, "#c69c77", 3);
  k.box(0, 8, z, 259, 8, 120, trim, 4);
  for (let i = 0; i < 3; i++) {
    k.box(0, 2 + i * 4, 67 + z - 7 * i, 87 - i * 5, 4, 18, white, 1.8);
  }
}

function flowerBox(k, x, y, z, width, color, bloom) {
  k.box(x, y, z, width, 11, 14, color, 3.2);
  k.box(x, y + 4, z, width + 3, 4, 16, ivory, 1.9);
  k.box(x, y + 8, z, width, 9, 13, "#247f59", 4);
  for (let i = -3; i <= 3; i++) {
    const dx = x + (i * width) / 7.6;
    const tilt = i % 2 ? 0.64 : -0.58;
    k.ball(
      dx,
      y + 12,
      z - 2,
      width / 11,
      i % 2 ? 5 : 8,
      6,
      i % 2 ? "#428f4e" : "#67b843",
    ).rotation.z = tilt;
    k.ball(dx, y + 8, z + 4, 3.5, 6, 4, "#50b951").rotation.z = -tilt;
    if (i % 2) {
      k.ball(dx, y + 15, z + 3, 4.4, 3.9, 4, Math.abs(i) === 3 ? bloom : white);
      k.ball(dx + 0.3, y + 17, z + 6, 1.9, 1.9, 1.9, honey);
    }
  }
}

function lantern(k, x, y, z) {
  k.box(x, y + 7, z + 3, 4, 4, 13, frame, 1.6);
  k.cyl(x, y, z + 8, 4.7, 4, 12, {
    color: "#fff6b0",
    emissive: "#ffb438",
    emissiveIntensity: 0.35,
  });
  k.cyl(x, y + 7, z + 8, 2, 7, 5, frame);
  k.cyl(x, y - 7, z + 8, 5, 2, 4, frame);
}

function bank(k) {
  const jade = "#087865";
  const mint = "#51d0af";
  const pine = "#125553";
  plinth(k, ivory);
  k.box(0, 56, -11, 244, 94, 94, jade, 9);
  k.box(0, 18, -9, 248, 14, 96, mint, 5);
  door(k, 36, ivory, pine);
  for (const s of sides) {
    windowBay(k, s * 76, 58, 36, 38, 54);
    flowerBox(k, s * 76, 21, 52, 40, pine, honey);
    // Turned bases, tapered shafts and stepped capitals on the colonnade.
    for (const x of [s * 42, s * 110]) {
      k.box(x, 16, 51, 26, 9, 24, ivory, 2.6);
      k.cyl(x, 22, 51, 10, 12, 6, gold);
      k.cyl(x, 58, 51, 8, 9.5, 69, white);
      k.cyl(x, 90, 51, 10, 10, 4, gold);
      k.cyl(x, 95, 51, 13, 9, 7, ivory);
      k.box(x, 100, 51, 28, 6, 26, white, 2.5);
    }
  }
  k.box(0, 105, 0, 266, 9, 133, ivory, 4);
  k.box(0, 114, 0, 260, 13, 127, pine, 5);
  k.box(0, 120, 0, 272, 5, 134, gold, 2.5);
  k.box(0, 125, 0, 274, 10, 136, mint, 5);
  for (const s of sides) {
    k.box(s * 94, 131, -3, 59, 7, 95, jade, 3);
    const skylight = k.group(s * 94, 134, -3);
    skylight.box(0, 0, 0, 51, 9, 84, "#176970", 4);
    for (let i = 0; i < 3; i++) {
      const z = -26 + i * 26;
      skylight.box(0, 5, z, 43, 4, 22, "#54bdbc", 2);
      skylight.box(0, 7, z, 3, 4, 23, "#b5ffdf", 1.5);
    }
  }
  // Ribbed copper dome sits on an octagonal drum.
  k.cyl(0, 133, -6, 66, 70, 13, ivory, 8);
  k.cyl(0, 140, -6, 64, 65, 6, gold);
  k.ball(0, 138, -6, 61, 52, 61, jade);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const rib = [];
    for (let j = 0; j <= 7; j++) {
      const t = (j * Math.PI) / 14;
      const r = Math.cos(t) * 61;
      rib.push([r * Math.cos(a), 138 + Math.sin(t) * 52, -6 + r * Math.sin(a)]);
    }
    k.tube(rib, 1.85, mint);
  }
  k.cyl(0, 191, -6, 9, 13, 6, ivory);
  k.ball(0, 199, -6, 8, 8, 8, gold);
  const coin = k.group(0, 154, 52);
  coin.root.rotation.x = -0.52;
  disc(coin, 0, 0, 0, 34, 11, "#d48014");
  disc(coin, 0, 0, 5, 33, 6, { color: "#ec9216", roughness: 0.46, metalness: 0.24 });
  coin.ring(0, 0, 8, 29, 3.2, "#ffdf60");
  // Embossed won symbol on the medallion.
  const mark = [
    [-17, 13],
    [-9, -14],
    [0, 10],
    [9, -14],
    [17, 13],
  ];
  for (let i = 1; i < mark.length; i++) {
    coin.rod([...mark[i - 1], 10], [...mark[i], 10], 3.1, ivory);
  }
  coin.box(0, 2, 10, 42, 4, 5.6, ivory, 2);
  coin.box(0, -4, 10, 42, 3.4, 5.6, ivory, 1.7);
}

// Each course overlaps the one below. Stagger the tile joints on alternate courses.
function pitchedRoof(k, y, z, eave, depth, color, shades, rows, gableGap = 0) {
  const run = Math.hypot(depth, y - eave);
  const slope = k.group(0, y, z);
  slope.root.rotation.x = Math.atan2(y - eave, depth);
  slope.box(0, -3, run / 2, 270, 10, run + 6, color, 4);
  const step = run / rows;
  for (let j = 0; j < rows; j++) {
    const edge = j % 2 ? 15 : 30;
    for (let x = -135; x < 135; ) {
      const w = Math.min(135 - x, x === -135 ? edge : 30);
      const tint = shades[(Math.floor((x + 135) / 30) + j * 2) % shades.length];
      if (j !== rows - 1 || Math.abs(x + w / 2) >= gableGap) {
        slope.box(x + w / 2, 3, step * (j + 0.5), w, 8, step + 2, tint, 3.8).rotation.x = -0.09;
      }
      x += w;
    }
  }
  k.box(0, y + 5, z, 273, 13, 16, color, 6.5);
}

function clockFace(k) {
  const face = k.group(0, 137.5, 59);
  face.root.rotation.x = -0.32;
  disc(face, 0, 0, 0, 30, 12, "#46376e");
  disc(face, 0, 0, 6, 26, 3, white);
  face.ring(0, 0, 8, 26, 2.4, gold);
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    const tick = face.box(21 * Math.sin(a), 21 * Math.cos(a), 9, 2.6, j % 3 ? 3 : 6, 2, frame, 1);
    tick.rotation.z = -a;
  }
  face.rod([0, 0, 11], [-10, 7, 11], 2.6, frame);
  face.rod([0, 0, 11], [13, 13, 11], 2.1, frame);
  disc(face, 0, 0, 12, 3.7, 4, "#f6773a");
}

function classroom(k) {
  const mauve = "#6351aa";
  const violet = "#8d73e8";
  const lavender = "#c1aeff";
  const cream = "#ffe3b2";
  plinth(k, cream);
  k.box(0, 58, -7, 250, 99, 92, cream, 6);
  k.box(0, 18, -6, 253, 16, 94, "#ce7358", 3);
  k.box(0, 25, -6, 255, 5, 96, ivory, 2.4);
  k.box(0, 98, -6, 260, 10, 100, white, 4);
  for (const s of sides) {
    // Paired tall windows with contrasting brick reveals.
    for (const x of [61, 100]) {
      windowBay(k, s * x, 61, 40, 24, 48, white);
      k.box(s * x, 90, 42, 32, 5, 9, "#df9975", 1.8);
    }
    for (let j = 0; j < 5; j++) {
      k.box(s * 121, 34 + 13 * j, 39, j % 2 ? 8 : 13, 9, 5, "#e5a176", 1.6);
    }
    flowerBox(k, s * 81, 22, 52, 62, mauve, "#ff8571");
  }
  pitchedRoof(k, 137, -30, 101, 84, mauve, [violet, "#9a7bea", "#8b73df"], 4);
  // A square belfry rises through the centre of the tiled roof.
  k.box(0, 88, 9, 78, 156, 89, lavender, 5);
  for (const s of sides) {
    k.box(s * 36, 89, 53, 9, 155, 10, white, 2.4);
    k.box(s * 36, 17, 53, 13, 11, 13, mauve, 2.5);
  }
  k.box(0, 94, 11, 87, 8, 101, mauve, 3.5);
  k.box(0, 98, 11, 90, 5, 103, ivory, 2.5);
  door(k, 54, white, "#544888");
  clockFace(k);
  k.box(0, 166, 10, 90, 9, 100, ivory, 4);
  k.box(0, 172, 10, 94, 8, 103, mauve, 4);
  k.cyl(0, 188, 10, 14, 67, 31, violet, 4).rotation.y = Math.PI / 4;
  for (const s of sides) {
    k.rod([s * 47, 173, 57], [s * 10, 204, 20], 2.4, lavender);
  }
  k.box(0, 204, 10, 24, 6, 24, mauve, 3);
  k.ball(0, 211, 10, 7, 7, 7, gold);
}

function marketBasket(k) {
  const basket = k.group(0, 141, -2);
  basket.root.rotation.x = -0.39;
  const cherry = "#da3542";
  // A grocer's basket with a crusty loaf, orange and apple.
  const bread = basket.group(-29, 31, -4);
  bread.root.rotation.z = 0.36;
  bread.ball(0, 0, 0, 11, 29, 11, "#f3a044");
  for (const y of [0, 9, 18]) {
    bread.ball(0, y, y < 13 ? 10 : 8, 7, 2.4, 2, ivory).rotation.z = 0.44;
  }
  for (const s of sides) {
    const x = 13 + s * 15;
    basket.ball(x, 25, 0, 17, 16, 15, s > 0 ? "#ff593a" : "#ffb71a");
    basket.ball(x + 6, 42, 0, 11, 5, 6, "#42aa57").rotation.z = 0.54;
    basket.ball(x - 5, 32, 13, 4, 2.4, 2, "#fff2cf").rotation.z = 0.4;
  }
  basket.box(0, 0, 0, 96, 39, 33, cherry, 9);
  basket.box(0, 16, 1, 108, 10, 38, "#fe6555", 4.7);
  for (let j = -2; j <= 2; j++) basket.box(j * 15, -3, 16, 7, 17, 4, ivory, 2);
  for (const s of sides) {
    basket.rod([s * 39, 16, 21], [s * 18, 44, 21], 4, "#493b53");
    basket.ball(s * 39, 16, 23, 5, 5, 3, honey);
  }
  basket.box(0, 44, 21, 46, 11, 11, "#493b53", 5);
}

function marketWindow(k, x, fruit) {
  const bay = k.group(x, 46, 39);
  bay.box(0, 0, 0, 73, 61, 6, wood, 3);
  bay.box(0, 0, 4, 65, 54, 4, "#22606a", 2);
  const produce = ["#f7533a", "#feb729", "#7adf60"];
  const books = ["#459fdf", "#ff9256", "#f4cc40", "#62cfb2"];
  for (const y of [-23, 0]) {
    bay.box(0, y, 11, 67, 4, 15, ivory, 2);
    if (fruit) {
      for (let i = -2; i <= 2; i++) {
        bay.ball(i * 12, y + 8, 13, 6, 6, 5, produce[(i + (y ? 2 : 3)) % 3]);
        bay.ball(i * 12 + 2, y + 14, 13, 4, 2, 3, "#6cc05a").rotation.z = 0.45;
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const h = i % 2 ? 13 : 17;
        const dx = (i - 2.5) * 9.7;
        bay.box(dx, y + h / 2 + 2, 12, 8.5, h, 9, books[(i + (y ? 2 : 0)) % 4], 1.7);
        bay.box(dx, y + 7, 16.5, 5, 2.5, 1, white, 0.5);
      }
    }
  }
  bay.box(0, -28, 7, 77, 7, 27, "#a95c34", 3);
}

function shop(k) {
  const tangerine = "#ffa237";
  const cherry = "#ec4650";
  plinth(k, "#ffdf9b", -5);
  k.box(0, 57, -13, 243, 96, 94, "#ffd580", 9);
  k.box(0, 16, -11, 246, 13, 94, "#ff8146", 4);
  const entrance = k.group(0, 11, 36);
  entrance.box(0, 32, 0, 55, 66, 12, ivory, 4);
  for (const s of sides) {
    entrance.box(s * 11.6, 30, 7, 23, 61, 6, "#19665d", 2);
    glass(entrance, s * 11.6, 33, 10.1, 17, 47);
    entrance.box(s * 5, 29, 11, 3, 14, 4, gold, 1.5);
  }
  marketWindow(k, -78, false);
  marketWindow(k, 78, true);
  k.box(0, 100, -10, 259, 14, 107, "#bd532c", 6);
  k.box(0, 108, -10, 269, 10, 113, ivory, 4);
  k.box(0, 117, -10, 272, 14, 116, tangerine, 7);
  k.box(0, 124, -10, 250, 7, 95, "#ed7a24", 3);
  k.box(0, 128, -10, 244, 6, 88, "#ffbb42", 3);
  marketBasket(k);
  for (const s of sides) {
    flowerBox(k, s * 94, 135, -28, 46, "#b95a31", cherry);
    lantern(k, s * 36, 57, 36);
  }
  // Striped canopy and individually scalloped valance.
  for (let j = -7; j <= 7; j++) {
    const color = j % 2 ? cherry : white;
    const x = j * 17.8;
    k.box(x, 110, 55, 17.95, 10, 42, color, 2.7).rotation.x = 0.38;
    k.box(x, 99, 73, 17.95, 12, 8, color, 3);
    k.ball(x, 94, 73, 8.9, 6, 4, color);
  }
}

function clubhouse(k) {
  const berry = "#aa3753";
  const rose = "#ef6577";
  const timber = "#ab593d";
  plinth(k, "#edbc80");
  k.box(0, 56, -4, 244, 95, 97, "#ffdaa3", 8);
  k.box(0, 20, -3, 246, 19, 101, timber, 6);
  for (const s of sides) {
    for (const x of [41, 117]) {
      k.box(s * x, 54, 45, 10, 86, 12, timber, 3);
    }
    windowBay(k, s * 79, 56, 45, 39, 44, white);
    flowerBox(k, s * 79, 25, 59, 51, timber, "#f93860");
  }
  k.box(0, 93, -3, 260, 13, 114, timber, 5);
  k.box(0, 100, -3, 266, 7, 117, ivory, 3);
  pitchedRoof(k, 166, -29, 102, 87, berry, [rose, "#f67581", "#ed6074"], 5, 50);
  // Brick chimney on the west slope.
  k.box(-85, 158, -14, 32, 59, 30, "#c77054", 4);
  k.box(-85, 187, -14, 40, 10, 38, ivory, 4);
  k.box(-85, 192, -14, 29, 5, 26, timber, 2);
  k.box(-85, 195, -14, 22, 2, 19, "#522f3b", 1);
  for (let i = 0; i < 3; i++) {
    k.box(-85 + (i % 2 ? 6 : -6), 156 + i * 10, 1, 16, 6, 3, "#ef9c6e", 1);
  }

  // Cross gable, with layered verge boards and a round attic window.
  const gable = new k.THREE.Shape();
  gable.moveTo(-49, 91);
  gable.lineTo(49, 91);
  gable.lineTo(49, 119);
  gable.lineTo(0, 177);
  gable.lineTo(-49, 119);
  gable.closePath();
  k.mesh(
    new k.THREE.ExtrudeGeometry(gable, {
      depth: 80,
      bevelSize: 2.5,
      bevelThickness: 2.5,
      bevelSegments: 4,
    }),
    ivory,
    0,
    0,
    -23,
  );
  for (const s of sides) {
    const rake = k.group(s * 28, 147, 20);
    rake.root.rotation.z = -s * 0.86;
    rake.box(0, 0, 0, 95, 16, 99, berry, 6);
    rake.box(0, 8, 0, 95, 9, 100, rose, 4);
    rake.box(0, 0, 49, 95, 8, 7, "#ff9e96", 3);
    lantern(k, s * 37, 71, 54);
  }
  k.box(0, 183, 21, 16, 14, 104, berry, 7);
  k.box(0, 95, 59, 107, 10, 11, timber, 4);
  const attic = k.group(0, 132, 65);
  attic.root.rotation.x = -0.21;
  disc(attic, 0, 0, -2, 20, 11, wood);
  disc(attic, 0, 0, 4, 16, 3, "#3397af");
  attic.ring(0, 0, 5, 16, 2, "#ffbd65");
  attic.box(0, 0, 6, 30, 3.6, 3, white, 1);
  attic.box(0, 0, 6, 3.6, 30, 3, white, 1);
  const porch = k.group(0, 11, 46);
  arch(porch, 0, 0, 0, 55, 76, 7, wood);
  arch(porch, 0, 0, 7, 44, 70, 3, "#d27b47");
  for (let i = -2; i <= 2; i++) {
    porch.box(i * 8, 17, 11, 7.4, 31, 2, i % 2 ? "#c56b3b" : "#d27b47", 0.8);
  }
  disc(porch, 0, 47, 12, 17, 4, ivory);
  disc(porch, 0, 47, 14, 13, 3, "#28798c");
  porch.box(0, 47, 16, 3, 27, 3, ivory, 1);
  porch.box(0, 47, 16, 27, 3, 3, ivory, 1);
  porch.ball(15, 24, 13, 4.5, 4.5, 4.5, gold);
}

export function buildLandmark(k, id) {
  const build = { bank, quiz_center: classroom, shop, my_room: clubhouse }[id];
  if (!build) throw new Error(`Unknown campus landmark: ${id}`);
  build(k);
}
