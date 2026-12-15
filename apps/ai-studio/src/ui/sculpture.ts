import { get } from "./dom";
const { sin, cos, PI } = Math;
const modes = ["LOOP", "FLOW", "WAVE"] as const;
// Project a stack of fluted discs along a closed 3D curve, back to front.
function sculpture(ctx: CanvasRenderingContext2D, mode: number) {
  const curve = (t: number) => {
    const r = 2 + cos(3 * t);
    if (mode === 1) return [3 * sin(t), 1.7 * sin(2 * t), 1.6 * cos(t)];
    if (mode === 2) return [2.5 * cos(t), 2.3 * sin(t), 2 * sin(4 * t)];
    return [r * cos(2 * t), r * sin(2 * t), 1.65 * sin(3 * t)];
  };
  ctx.clearRect(0, 0, 1200, 1080);
  const discs = [];
  for (let n = 0; n < 320; n++) {
    const t = (n * 2 * PI) / 320;
    const [x, y, z] = curve(t);
    const [u, v, w] = curve(t + 0.001);
    const angle = Math.atan2(v - y, u - x);
    const tilt = Math.abs(w - z) / Math.hypot(u - x, v - y, w - z);
    discs.push({ x, y, z, angle, tilt });
  }
  for (const { x, y, z, angle, tilt } of discs.sort((a, b) => a.z - b.z)) {
    ctx.save();
    ctx.translate(600, 495);
    ctx.scale(0.91, 0.91);
    ctx.rotate(-0.42);
    const scale = mode ? 146 : 144;
    ctx.translate(x * scale + (mode ? 0 : -42), y * scale);
    const light = ctx.createLinearGradient(-86, -112, 86, 112);
    const l = z * 7;
    light.addColorStop(0, "#c0d8ff");
    light.addColorStop(0.23, "hsl(232 100% " + (70 + l) + "%)");
    light.addColorStop(0.6, "hsl(240 97% " + (48 + l) + "%)");
    light.addColorStop(1, "#080a72");
    ctx.fillStyle = light;
    ctx.strokeStyle = "rgba(188,215,255,.73)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(9, 128 * tilt), 128, angle, 0, 2 * PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
export function mountSculpture() {
  const canvas = get<HTMLCanvasElement>(".sculpture canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const caption = get(".sculpture figcaption");
  const output = get(".sculpture output");
  let mode = 0;
  function show(next: number) {
    mode = (next + modes.length) % modes.length;
    if (ctx) sculpture(ctx, mode);
    output.textContent = "0" + (mode + 1) + " / 03　 " + modes[mode];
  }
  caption.querySelectorAll("button").forEach((btn, i) => {
    btn.onclick = () => show(mode + (i ? 1 : -1));
  });
  show(0);
  caption.hidden = false;
}
