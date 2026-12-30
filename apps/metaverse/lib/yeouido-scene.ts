import { WORLD_HEIGHT, WORLD_WIDTH, type TownZoneId } from "@repo/utils/metaverse";
import { speedTiles } from "./campus";
import { company, districtBoosts, districtZones, outline, plazaPads, plazaSign } from "./yeouido";

const outlines = { O: outline("O"), X: outline("X") };
type Pen = CanvasRenderingContext2D;

// Keep a playable low-cost floor plan if the artwork has not arrived.
export function districtPlan() {
  const layer = document.createElement("canvas");
  layer.width = WORLD_WIDTH;
  layer.height = WORLD_HEIGHT;
  const c = layer.getContext("2d")!;
  c.fillStyle = "#f5dfcb";
  c.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  c.fillStyle = "#8fcde9";
  c.fillRect(0, 0, WORLD_WIDTH, 300);
  for (const z of districtZones) {
    if (z.id === "ox_plaza") continue;
    c.fillStyle = z.color;
    const { x, y, width, height } = z.rect;
    c.fillRect(x, y, width, height);
  }
  for (const side of ["O", "X"] as const) {
    const { x, y, width, height } = plazaPads[side];
    c.fillStyle = side === "O" ? "#42afea" : "#f26f71";
    c.beginPath();
    for (const pt of outlines[side]) c.lineTo(pt.x, pt.y);
    c.closePath();
    c.fill();
    c.fillStyle = "white";
    c.font = "800 108px sans-serif";
    c.textAlign = "center";
    c.fillText(side, x + width / 2, y + height / 2 + 40);
  }
  return layer;
}

function sign(c: Pen, label: string, x: number, y: number, active = false) {
  const width = Math.ceil(c.measureText(label).width) + 28;
  c.beginPath();
  c.roundRect(x - width / 2, y - 15, width, 31, 9);
  c.fillStyle = active ? "#116944" : "#fffffffa";
  c.shadowColor = "#142a4866";
  c.shadowOffsetY = 3;
  c.shadowBlur = 7;
  c.fill();
  c.shadowColor = "transparent";
  c.lineWidth = 1.6;
  c.strokeStyle = "white";
  c.stroke();
  c.fillStyle = active ? "white" : "#132c35";
  c.fillText(label, x, y + 1);
}

export function drawDistrict(
  c: Pen,
  t: number,
  zone: TownZoneId | null,
  pad: "O" | "X" | null,
  hover: TownZoneId | null,
  completed: readonly string[],
  round: boolean,
) {
  c.save();
  c.font = "800 15px Pretendard, 'Malgun Gothic', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  sign(c, "한강 산책로", 960, 279);
  sign(c, "여의도역", 960, 1062);
  for (const z of districtZones) {
    if (z.id === "ox_plaza") {
      if (!round) sign(c, z.label, plazaSign.x, plazaSign.y, zone === z.id || hover === z.id);
      continue;
    }
    const p = z.triggerRect;
    const cx = p.x + p.width / 2,
      cy = p.y + p.height / 2;
    const active = zone === z.id || hover === z.id;
    sign(
      c,
      (completed.includes(company[z.id]) ? "✓ " : "") + z.label + " · " + z.subtitle,
      cx,
      cy - 116,
      active,
    );
    c.fillStyle = active ? "#13754c99" : "#fff9";
    c.strokeStyle = "#fff";
    c.beginPath();
    c.ellipse(cx, cy, 35, 9, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    const y = cy - 14 + Math.sin(t / 280) * 2;
    c.beginPath();
    c.moveTo(cx - 7, y - 5);
    c.lineTo(cx, y);
    c.lineTo(cx + 7, y - 5);
    c.lineWidth = 4;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.strokeStyle = "#126842";
    c.stroke();
  }
  if (pad) {
    c.strokeStyle = "#fff4ac";
    c.lineWidth = 6;
    c.beginPath();
    for (const pt of outlines[pad]) c.lineTo(pt.x, pt.y);
    c.closePath();
    c.stroke();
  }
  speedTiles(c, t, districtBoosts);
  // A few petals drift downwind near the trees. Pause when reduced motion is requested.
  if (t && !round) {
    for (let i = 0; i < 38; i++) {
      const phase = (t / 6300 + i * 0.38197) % 1;
      const x = ((i * 349) % WORLD_WIDTH) + phase * 72 + Math.sin(phase * 7 + i) * 12;
      const y = 265 + ((i * 131) % 840) + phase * 118;
      c.globalAlpha = Math.sin(phase * Math.PI) * 0.88;
      c.fillStyle = i % 2 ? "#ffd2e5" : "#fff9f6";
      c.beginPath();
      c.ellipse(x, y, 3.6, 1.9, i + phase * 4, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}
