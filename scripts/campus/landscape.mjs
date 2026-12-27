// Paint the fixed orthographic camera once at build time, reusing each studio render.
import { studio } from "./studio.mjs";
import { buildLandmark } from "./buildings.mjs";
import { buildProp } from "./props.mjs";
import { sportModels } from "./sports.mjs";
import {
  WORLD_WIDTH as W,
  WORLD_HEIGHT as H,
  TOWN_ZONES,
  CAMPUS_STAIRCASES,
  SOLID_OBSTACLES,
} from "../../packages/utils/src/metaverse/collision.ts";

window.drawCampus = () => {
  const snap = studio(),
    cache = new Map();
  const canvas = document.createElement("canvas");
  const scale = 2;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const c = canvas.getContext("2d", { alpha: false });
  c.scale(scale, scale);
  c.imageSmoothingQuality = "high";
  // A second, half-resolution pass stores each silhouette's ground Y in six-unit steps.
  // The client only needs to compare these values near actors, never read from the visible canvas.
  const depth = document.createElement("canvas");
  depth.width = W / 2;
  depth.height = H / 2;
  const mask = depth.getContext("2d", { alpha: false });
  const matte = document.createElement("canvas");
  const pen = matte.getContext("2d");
  const tau = Math.PI * 2;
  let seed = 72;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const choose = (a) => a[Math.floor(random() * a.length)];
  const grad = (y, h, ...colors) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((a, i) => g.addColorStop(i / (colors.length - 1), a));
    return g;
  };
  function paint(fill, stroke, size = 1) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = size;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function box(x, y, w, h, r, ...args) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(...args);
  }
  function oval(x, y, w, h, ...args) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, tau);
    paint(...args);
  }
  function line(x, y, a, b, color, size = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    paint(null, color, size);
  }
  function shade(x, y, w, h, a = 0.38) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(15,38,57," + a + ")");
    g.addColorStop(0.6, "rgba(22,55,66," + a * 0.63 + ")");
    g.addColorStop(1, "rgba(22,60,80,0)");
    oval(0, 0, 1, 1, g);
    c.restore();
  }
  const buildings = TOWN_ZONES.filter((z) => z.id !== "ox_plaza").map((z) => z.id);
  function place(id, x, y, w, h, flip = false) {
    if (!cache.has(id))
      cache.set(
        id,
        snap(sportModels[id] ?? (buildings.includes(id) ? buildLandmark : buildProp), id),
      );
    const prop = cache.get(id);
    w ??= prop.width;
    h ??= (w * prop.height) / prop.width;
    const tree = ["oak", "sakura", "pine"].includes(id),
      block = buildings.includes(id);
    const dy = tree
      ? 7
      : block
        ? h * 0.17
        : id === "fountain"
          ? h * 0.38
          : Math.min(w * 0.12, h * 0.18);
    if (id !== "terrace") {
      shade(x + w * 0.06, y - dy, w * 0.66, Math.max(dy * 1.65, w * 0.12), 0.38);
      shade(x, y - dy, w * (tree ? 0.25 : 0.52), Math.max(4, dy * 1.32), 0.47);
      if (tree || block) shade(x + w * 0.2, y - dy - 5, w * 0.57, w * 0.23, 0.23);
    }
    c.save();
    c.translate(x, y);
    if (flip) c.scale(-1, 1);
    c.shadowColor = "rgba(29,50,68,.24)";
    c.shadowBlur = scale * (w > 120 ? 8 : 4);
    c.shadowOffsetX = scale * Math.min(8, w * 0.04);
    c.shadowOffsetY = scale * (block ? 6 : 3);
    c.drawImage(prop.image, -w / 2, -h, w, h);
    c.restore();
    if (id === "stairs" || id === "bridge" || id === "ball" || y <= 0) return;
    matte.width = Math.ceil(w / 2);
    matte.height = Math.ceil(h / 2);
    if (flip) {
      pen.translate(matte.width, 0);
      pen.scale(-1, 1);
    }
    pen.drawImage(prop.image, 0, 0, matte.width, matte.height);
    pen.globalCompositeOperation = "source-in";
    const ground = Math.round((y - dy * 0.55) / 6);
    pen.fillStyle = "rgb(" + ground + "," + ground + "," + ground + ")";
    pen.fillRect(0, 0, matte.width, matte.height);
    mask.drawImage(matte, Math.round((x - w / 2) / 2), Math.round((y - h) / 2));
  }
  function grass(x, y, w, h, r) {
    c.save();
    box(x, y, w, h, r, grad(y, h, "#78c888", "#a4dc86", "#8bd587", "#68c38b"));
    c.clip();
    for (let i = 0; i < (w * h) / 130; i++) {
      const a = x + w * random(),
        b = y + h * random();
      oval(
        a,
        b,
        1 + random() * 5,
        1 + random() * 2,
        choose(["#f6ffac38", "#45a87939", "#efffa531", "#56b16644"]),
      );
      if (random() < 0.24) {
        for (let j = -1; j <= 1; j++)
          line(
            a + j * 2,
            b,
            a + j * 3.7,
            b - 2 - random() * 3,
            choose(["#52ad6f98", "#d9f99a", "#70bc62"]),
            1.6,
          );
      }
      if (random() < 0.065) {
        for (let j = 0; j < 3; j++) {
          const u = a + random() * 14,
            v = b + random() * 6;
          oval(u, v + 1.2, 2.4, 1.8, "#28664865");
          oval(u, v, 2.5, 1.8, choose(["#fff8de", "#fff5a9", "#fff8de", "#ffb5a2"]));
          oval(u, v, 0.85, 0.68, "#ffb646");
        }
      }
    }
    c.restore();
  }
  function pave(x, y, w, h, r = 18, tone = "sand") {
    c.save();
    const cream = tone === "sand";
    box(x, y + 3, w, h, r, "#47774c45");
    box(x, y, w, h, r, cream ? "#d7b48c" : "#acb5bd", "#eff8cf", 2);
    c.clip();
    const colors = cream
      ? ["#efcda3", "#f5d8b4", "#f7dcbe", "#f4d6b0", "#f9dbb1"]
      : ["#dadfde", "#e7e9e0", "#e0e3e1", "#d4dfdf", "#e5e5db"];
    for (let j = Math.floor(y / 19); j < (y + h) / 19; j++) {
      for (let i = Math.floor(x / 42) - 1; i * 42 < x + w; i++) {
        const a = i * 42 + 21 * (j % 2),
          b = j * 19;
        box(a, b, 41.4, 18.3, 2, choose(colors));
        line(a + 2, b + 1, a + 39, b + 1, "#ffffff65", 1.1);
      }
    }
    box(x + 2, y + 2, w - 4, h - 4, r, null, "#fffae392", 3);
    c.restore();
  }
  function bed(x, y, w, h, r = 22) {
    box(x, y + 5, w, h, r, "#a07655");
    box(x, y, w, h, r, "#f4cc93", "#fff7da", 2);
    grass(x + 5, y + 4, w - 10, h - 10, Math.max(2, r - 5));
    box(x + 6, y + 6, w - 12, h - 14, Math.max(1, r - 6), null, "#28744138", 3);
  }
  function pond() {
    const x = 315;
    shade(x + 7, 641, 120, 163, 0.35);
    box(232, 494, 166, 263, 70, "#c6a684", "#ffdfb1", 4);
    box(
      242,
      502,
      146,
      246,
      67,
      grad(502, 240, "#1886b3", "#4fd4e3", "#20afce", "#62dfdc"),
      "#89e7dc",
      3,
    );
    c.save();
    c.clip();
    for (let i = 0; i < 200; i++) {
      const u = 240 + random() * 150,
        v = 500 + random() * 250;
      oval(u, v, random() * 11 + 2, random() * 1.6, "#d2ffff55");
    }
    for (const [u, v] of [
      [275, 545],
      [299, 532],
      [351, 695],
      [329, 711],
      [281, 669],
      [365, 555],
    ]) {
      oval(u, v, 18, 11, null, "#c4fbff8c", 1);
      oval(u, v + 2, 12, 8, "#218990");
      oval(u, v, 12, 8, "#72c95c", "#a4f38f");
      for (let j = 0; j < 5; j++)
        oval(
          u + 3 * Math.cos((j * tau) / 5),
          v - 2 + 2.4 * Math.sin((j * tau) / 5),
          3,
          2.8,
          "#ffdbef",
        );
      oval(u, v - 2, 2, 1.8, "#ffc447");
    }
    c.restore();
    for (let j = 0; j < 40; j++) {
      const t = (tau * j) / 40,
        u = x + 78 * Math.sin(t),
        v = 625 + 125 * Math.cos(t);
      if (Math.abs(v - 625) < 40) continue;
      const rad = 6 + random() * 5;
      oval(u, v + 2, rad, rad * 0.76, "#947f6c");
      oval(u, v, rad, rad * 0.74, grad(v - rad, rad * 1.65, "#fff3d9", "#d9c0a1"));
    }
    place("bridge", 315, 661, 189, 91);
  }
  function track() {
    // Recessed running lanes and clipped alternating lawn stripes.
    const white = "#f5ffdc";
    box(514, 548, 892, 355, 174, "#6eac6d");
    box(514, 543, 892, 355, 174, "#fbe3bf", "#e6ffcc", 2);
    box(519, 548, 882, 345, 170, grad(548, 345, "#b95944", "#ec895e", "#f28f69", "#da6649"));
    for (let i = 0; i < 4; i++) {
      const d = i * 15;
      box(
        523 + d,
        552 + d,
        874 - 2 * d,
        337 - 2 * d,
        166 - d,
        null,
        "#fff3dcce",
        i === 3 ? 3 : 1.6,
      );
    }
    c.save();
    box(570, 599, 780, 243, 119, grad(599, 243, "#58b777", "#73cc7f", "#64c381"));
    c.clip();
    for (let i = 0; i < 20; i++)
      box(570 + i * 39, 599, 39, 244, 0, i % 2 ? "#d3ff9230" : "#07926921");
    for (let i = 0; i < 5100; i++) {
      const x = 570 + 780 * random(),
        y = 599 + 243 * random();
      line(x, y, x + 1, y - 1.6, random() < 0.5 ? "#ebffb041" : "#0a905734");
    }
    box(570, 599, 780, 243, 119, null, "#19694638", 8);
    box(634, 615, 652, 210, 3, null, white, 2.8);
    line(960, 615, 960, 825, white, 2.5);
    oval(960, 720, 78, 56, null, white, 2.8);
    oval(960, 720, 4.6, 3.3, white);
    for (const dir of [1, -1]) {
      c.save();
      c.translate(960, 720);
      c.scale(dir, 1);
      box(226, -69, 100, 138, 1, null, white, 2.4);
      box(286, -44, 40, 88, 1, null, white, 2.3);
      oval(254, 0, 3, 2.3, white);
      c.beginPath();
      c.ellipse(254, 0, 46, 33, 0, Math.PI * 0.71, Math.PI * 1.29);
      paint(null, white, 2.4);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(
          326,
          s * 105,
          14,
          11,
          0,
          s < 0 ? Math.PI * 0.5 : Math.PI,
          s < 0 ? Math.PI : Math.PI * 1.5,
        );
        paint(null, white, 2.4);
      }
      c.restore();
    }
    c.restore();
    for (const dir of [-1, 1]) {
      c.save();
      c.translate(960, 720);
      c.scale(dir, dir);
      c.fillStyle = "#fff7df";
      c.textAlign = "center";
      c.font = "bold italic 12px Arial";
      for (let j = 0; j < 3; j++) {
        const y = 129 + j * 15;
        c.save();
        c.translate(195, y);
        c.scale(dir, dir);
        c.fillText(String(j + 1), 0, 4);
        c.restore();
        line(182, y - 7, 182, y + 7, "#fff2dc", 1.7);
        for (const x of [-192, 175]) {
          line(x, y, x - 12, y, "#fff7df", 1.8);
          line(x - 12, y, x - 7, y + 3, "#fff7df", 1.8);
          line(x - 12, y, x - 7, y - 3, "#fff7df", 1.8);
        }
      }
      c.restore();
    }
  }
  function arena() {
    box(641, 58, 638, 300, 40, "#7a6f68");
    box(641, 52, 638, 300, 40, grad(52, 300, "#27578b", "#4391b0"), "#fff8df", 5);
    c.save();
    box(666, 68, 588, 267, 22, "#9e7448", "#fcf6da", 3);
    c.clip();
    for (let j = 0; j < 21; j++) {
      for (let i = -1; i < 7; i++) {
        const x = 666 + i * 88 + (j % 3) * 29,
          y = 68 + j * 13;
        box(x, y, 87.3, 12.5, 0, choose(["#eca759", "#ffca82", "#ffc078", "#f2ad65"]));
        line(x, y, x + 88, y, "#fff5cd9a");
        for (let n = 0; n < 6; n++)
          line(
            x + random() * 40,
            y + 2 + n * 1.6,
            x + 45 + random() * 40,
            y + 2 + n * 1.6,
            "#b3612b25",
            0.65,
          );
      }
    }
    line(960, 68, 960, 335, "#fff4df", 3);
    oval(960, 202, 53, 45, "#f2914a", "#fff4df", 3);
    for (const x of [666, 1254]) {
      oval(x, 202, 128, 108, null, "#fff4df", 2.5);
      box(x - 80, 158, 160, 88, 2, "#d75e43", "#fff4df", 2);
    }
    c.restore();
    for (const x of [684, 1236]) place("hoop", x, 218, 56);
  }

  grass(0, 0, W, H, 0);
  pave(62, 283, W - 124, 167, 45, "stone");
  pave(370, 147, 1180, 145, 26, "stone");
  pave(607, 18, 706, 369, 55, "stone");
  for (const x of [295, 1625]) {
    pave(x - 157, 106, 314, 236, 32, "stone");
    pave(x - 63, 395, 126, 410, 15);
    pave(x - 180, 746, 360, 326, 42);
  }
  pave(61, 581, 1798, 78, 36);
  pave(437, 478, 1046, 69, 24);
  pave(432, 510, 80, 557);
  pave(1408, 510, 80, 557);
  pave(22, 1010, 1876, 84, 42);
  pave(871, 872, 178, 405, 52);
  pave(408, 902, 1104, 61, 30);
  for (const x of [644, 1276]) {
    pave(x - 57, 1038, 114, 256, 56);
    pave(x - 81, 1087, 162, 155, 72);
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i <= 23; i++) {
      const x = i * 86 + (j % 2) * 42 - 30;
      const id = choose(["pine", "pine", "oak", "sakura"]);
      place(id, x, -6 + j * 54 + 18 * random(), 89 + random() * 55, undefined, i % 2 === 1);
    }
  }
  arena();
  for (const s of [1, -1]) {
    const X = (x) => (s === 1 ? x : W - x);
    const put = (id, x, y, w, h) => place(id, X(x), y, w, h, s === -1);
    const garden = (x, y, w, h, r) => bed(X(x) - w / 2, y, w, h, r);
    garden(518, 102, 163, 69, 31);
    put("oak", 485, 151, 90);
    put("sakura", 563, 148, 110);
    put("hedge", 523, 166, 103);
    put("lamp", 613, 190, 30);
    garden(542, 280, 146, 51, 23);
    put("hedge", 540, 325, 124);
    put("planter", 456, 305, 48);
    put("lamp", 128, 302, 34);
    put("bench", 123, 386, 93);
    put("planter", 60, 386, 42);
    put("bench", 723, 394, 102);
    put("lamp", 803, 396, 29);
    put("planter", 647, 394, 41);
    garden(465, 380, 261, 56, 22);
    put("hedge", 447, 409, 84);
    put("sakura", 531, 415, 91);
    put("hedge", 509, 429, 105);
    put("hedge", 390, 428, 92);
    put("lamp", 587, 409, 28);
    for (const x of [142, 447]) put("pine", x, 209, 86);
    for (const x of [152, 440]) put("hedge", x, 269, 90);
  }
  for (const z of TOWN_ZONES) {
    if (z.id === "ox_plaza") continue;
    const x = z.rect.x + z.rect.width / 2;
    const lower = z.rect.y > 500;
    if (lower) {
      for (const d of [-1, 1]) place("pine", x + d * 137, 918, 82);
    }
    place(z.id, x, lower ? 1004 : 288, lower ? 281 : 282, lower ? 194 : undefined);
  }
  for (const wall of SOLID_OBSTACLES.filter((r) => r.height === 28)) {
    const n = Math.ceil(wall.width / 180),
      w = wall.width / n;
    box(wall.x, 429, wall.width, 66, 0, grad(429, 66, "#4b3f42", "#594e3f66", "#5b423600"));
    for (let j = 0; j < n; j++) place("terrace", wall.x + w * (j + 0.5), 487, w + 3, 70);
  }
  for (const { rect: r } of CAMPUS_STAIRCASES)
    place("stairs", r.x + r.width / 2, r.y + r.height, r.width + 14, 113);
  pond();
  pave(1523, 513, 202, 215, 98);
  place("fountain", 1625, 708, 184);
  track();
  for (const s of [1, -1]) {
    const X = (x) => (s === 1 ? x : W - x);
    const put = (id, x, y, w, h) => place(id, X(x), y, w, h, s === -1);
    for (const x of [212, 401]) put("hedge", x, 543, 74);
    put("oak", 167, 565, 108);
    put("pine", 92, 557, 73);
    put("bench", 112, 693, 91);
    put("lamp", 186, 689, 27);
    put("sakura", 122, 806, 114);
    put("hedge", 172, 781, 83);
    put("hedge", 395, 732, 63);
    put("lamp", 427, 704, 26);
    put("sakura", 476, 561, 128);
    put("hedge", 544, 550, 98);
    put("sportLight", 615, 546, 53);
    put("stands", 735, 551, 178);
    put("lamp", 859, 536, 31);
    put("planter", 855, 553, 37);
    put("goal", 619, 765, 51, 109);
    put("flag", 648, 610, 35);
    put("flag", 648, 842, 35);
    put("hedge", 489, 889, 82);
    put("oak", 507, 880, 83);
    put("hedge", 565, 885, 83);
    put("sportLight", 603, 887, 51);
    put("sakura", 682, 1000, 125);
    put("hedge", 616, 989, 89);
    put("bench", 794, 992, 103);
    put("lamp", 864, 987, 32);
    put("planter", 726, 993, 45);
    put("planter", 485, 990, 47);
    put("lamp", 104, 995, 30);
    put("bench", 200, 1170, 105);
    put("lamp", 270, 1161, 32);
    put("sakura", 325, 1194, 151);
    put("hedge", 394, 1175, 101);
    put("bench", 805, 1172, 94);
    put("planter", 733, 1161, 42);
    put("sakura", 808, 1260, 149);
    put("hedge", 867, 1254, 86);
    put("pine", 516, 1155, 76);
  }
  place("ball", 1068, 773, 24);
  for (const x of [644, 1276]) {
    for (let i = 0; i < 12; i++) {
      const t = (i * tau) / 12;
      oval(x + 67 * Math.sin(t), 1167 + 63 * Math.cos(t), 13, 8, "#fff3ca", "#d79d6d", 1.2);
    }
  }
  place("fountain", 644, 1214, 156);
  place("sakura", 1276, 1225, 174);
  for (let i = 0; i < 22; i++) {
    const x = i * 93 + 13;
    if (Math.abs(x - 960) > 150)
      place(choose(["pine", "oak", "sakura"]), x, 1315 + random() * 44, 110 + random() * 42);
  }
  for (const s of [1, -1]) {
    for (let i = 0; i < 16; i++) {
      const x = random() * 50 - 7,
        y = i * 82 + 71;
      place(choose(["oak", "sakura", "pine"]), s === 1 ? x : W - x, y, 100 + random() * 36);
    }
  }
  // Subtle film grain breaks up flat paving while preserving the model colors.
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = (random() - 0.5) * 4;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
  }
  c.putImageData(pixels, 0, 0);
  return { canvas, depth };
};
