import {
  VIEWPORT_WIDTH,
  VIEWPORT_HEIGHT,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from "@repo/utils/metaverse";

// Use the same logical pixels for the projected world, 3D camera, HUD and hit tests.
// Follow the screen's shape without stretching models or magnifying the whole world on phones.
export function campusViewport(
  cssWidth: number,
  cssHeight: number,
  immersive: boolean,
) {
  const scale = Math.max(
    0.93,
    cssWidth / WORLD_WIDTH,
    cssHeight / WORLD_HEIGHT,
    Math.sqrt((cssWidth * cssHeight) / (VIEWPORT_WIDTH * VIEWPORT_HEIGHT)),
  );
  const width = immersive
    ? Math.max(1, Math.round(cssWidth / scale))
    : VIEWPORT_WIDTH;
  const height = immersive
    ? Math.max(1, Math.round(cssHeight / scale))
    : VIEWPORT_HEIGHT;
  const miniScale = Math.min(1, width / 550, height / 420);
  const miniWidth = 172 * miniScale;
  const miniHeight = 114 * miniScale;
  return {
    width,
    height,
    density: immersive ? scale : 1,
    mini: {
      x: width - miniWidth - 14,
      y: 14,
      width: miniWidth,
      height: miniHeight,
      scale: miniScale,
    },
  };
}

export function campusCoordinates(
  view: ReturnType<typeof campusViewport>,
  rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
  x: number,
  y: number,
) {
  const vx = ((x - rect.left) / rect.width) * view.width;
  const vy = ((y - rect.top) / rect.height) * view.height;
  const { mini } = view;
  const dx = (vx - mini.x) / mini.width,
    dy = (vy - mini.y) / mini.height;
  const mapPoint =
    dx >= 0 && dx <= 1 && dy >= 0 && dy <= 1
      ? { x: dx * WORLD_WIDTH, y: dy * WORLD_HEIGHT }
      : null;
  return { vx, vy, mapPoint };
}
