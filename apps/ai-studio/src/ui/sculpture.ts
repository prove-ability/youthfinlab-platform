import { get } from "./dom";
const { sin, cos, PI } = Math;
const modes = ["LOOP", "FLOW", "WAVE"] as const;
const count = 320;
const duration = 760;

type Point = { x: number; y: number; z: number };
function shape(mode: number): Point[] {
  return Array.from({ length: count }, (_, n) => {
    const t = (n * 2 * PI) / count;
    const r = 2 + cos(3 * t);
    if (mode === 1)
      return { x: 3 * sin(t), y: 1.7 * sin(2 * t), z: 1.6 * cos(t) };
    if (mode === 2)
      return { x: 2.5 * cos(t), y: 2.3 * sin(t), z: 2 * sin(4 * t) };
    return {
      x: r * cos(2 * t) - 42 / 144,
      y: r * sin(2 * t),
      z: 1.65 * sin(3 * t),
    };
  });
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Interpolate in model space before projecting so highlights and occlusion
// follow the turning ribs. The final small counter-turn settles the new shape.
function turn(
  from: Point[],
  to: Point[],
  time: number,
  direction: number,
  result: Point[],
) {
  const t = 1 - (1 - time) ** 3 * (1 + 3 * time);
  const angle = direction * (1.04 * sin(PI * t) - 0.11 * sin(PI * time) ** 2);
  const c = cos(angle),
    s = sin(angle);
  const lift = 0.13 * sin(PI * t);
  for (let i = 0; i < count; i++) {
    const p = from[i];
    const x = mix(p.x, to[i].x, t),
      z = mix(p.z, to[i].z, t);
    const dest = result[i];
    dest.x = c * x + s * z;
    dest.y = mix(p.y, to[i].y, t) - lift;
    dest.z = c * z - s * x;
  }
  return result;
}

type Disc = Point & { index: number; angle: number; tilt: number };

function createRenderer(ctx: CanvasRenderingContext2D) {
  // Stable buffers: restore original index order for equal-depth discs.
  const discs: Disc[] = Array.from({ length: count }, (_, index) => ({
    index,
    x: 0,
    y: 0,
    z: 0,
    angle: 0,
    tilt: 0,
  }));
  const ordered = discs.slice();
  const gradients = new Map<number, CanvasGradient>();
  const shadeSteps = 8; // 1/8 percentage point; max error 0.0625pp.
  const maxCached = 512;
  function gradient(l: number) {
    const light = ctx.createLinearGradient(-86, -112, 86, 112);
    light.addColorStop(0, "#c0d8ff");
    light.addColorStop(0.23, "hsl(232, 100%, " + (70 + l) + "%)");
    light.addColorStop(0.6, "hsl(240, 97%, " + (48 + l) + "%)");
    light.addColorStop(1, "#080a72");
    return light;
  }
  function lightFor(z: number, moving: boolean) {
    const l = z * 7;
    // Preserve exact final-state shading. Never quantize stationary graphics.
    if (!moving) return gradient(l);
    const key = Math.round(l * shadeSteps);
    let light = gradients.get(key);
    if (!light) {
      light = gradient(key / shadeSteps);
      if (gradients.size < maxCached) gradients.set(key, light);
    }
    return light;
  }
  return function draw(points: Point[], scale: number, moving = false) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (let i = 0; i < count; i++) {
      const p = points[i];
      const prev = points[(i + count - 1) % count],
        next = points[(i + 1) % count];
      const dx = next.x - prev.x,
        dy = next.y - prev.y,
        dz = next.z - prev.z;
      const disc = discs[i];
      disc.x = p.x;
      disc.y = p.y;
      disc.z = p.z;
      disc.angle = Math.atan2(dy, dx);
      disc.tilt = Math.abs(dz) / (Math.hypot(dx, dy, dz) || 1);
    }
    ordered.sort((a, b) => a.z - b.z || a.index - b.index);
    ctx.save();
    ctx.scale(ctx.canvas.width / 1200, ctx.canvas.height / 1080);
    ctx.translate(600, 495);
    ctx.scale(0.91, 0.91);
    ctx.rotate(-0.42);
    ctx.strokeStyle = "rgba(188,215,255,.73)";
    ctx.lineWidth = 2;
    for (const { x, y, z, angle, tilt } of ordered) {
      ctx.save();
      ctx.translate(x * scale, y * scale);
      // The gradient is transformed at paint time, not at creation time.
      // Keep the disc-local transform, including across canvas resizing.
      ctx.fillStyle = lightFor(z, moving);
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(9, 128 * tilt), 128, angle, 0, 2 * PI);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };
}
export function mountSculpture() {
  const canvas = get<HTMLCanvasElement>(".sculpture canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;
  const draw = createRenderer(ctx);
  function resize(width: number) {
    if (canvas.width === width) return;
    canvas.width = width;
    canvas.height = width * 0.9;
  }
  const caption = get(".sculpture figcaption");
  const output = get(".sculpture output");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const shapes = modes.map((_, i) => shape(i));
  const movingPoints = shapes[0].map((p) => ({ ...p }));
  let mode = 0,
    points = shapes[0],
    scale = 144,
    frame = 0;
  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    points = shapes[mode];
    scale = mode ? 146 : 144;
    resize(1200);
    draw(points, scale);
    delete canvas.dataset.turning;
  }
  function show(direction: number) {
    mode = (mode + direction + modes.length) % modes.length;
    output.textContent = "0" + (mode + 1) + " / 03　 " + modes[mode];
    if (reduced.matches) return finish();
    cancelAnimationFrame(frame);
    // Retarget from the visible pose, even during rapid reversals.
    const from = points.map((p) => ({ ...p })),
      startScale = scale,
      start = performance.now();
    const movingWidth = canvas.clientWidth < 400 ? 540 : 720;
    const target = shapes[mode];
    const targetScale = mode ? 146 : 144;
    canvas.dataset.turning = String(direction);
    function tick(now: number) {
      const time = Math.max(0, (now - start) / duration);
      if (time >= 1) return finish();
      resize(movingWidth);
      points = turn(from, target, time, direction, movingPoints);
      scale = mix(startScale, targetScale, time);
      draw(points, scale, true);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  const onMotionChange = () => {
    if (frame && reduced.matches) finish();
  };
  if (typeof reduced.addEventListener === "function") {
    reduced.addEventListener("change", onMotionChange);
  } else {
    reduced.addListener(onMotionChange);
  }
  caption.querySelectorAll("button").forEach((btn, i) => {
    btn.onclick = () => show(i ? 1 : -1);
  });
  finish();
  caption.hidden = false;
}
