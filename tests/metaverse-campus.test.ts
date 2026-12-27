import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CAMPUS_STAIRCASES,
  PLAYER_SPAWN,
  TOWN_ZONES,
  TOWN_DISCOVERY_SPOTS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  detectActiveZone,
} from "@repo/utils/metaverse";
import {
  campusZoneAt,
  drawCampusForeground,
} from "../apps/metaverse/lib/campus";
import {
  campusCoordinates,
  campusViewport,
} from "../apps/metaverse/lib/campus-viewport";
import { requestCampusFullscreen } from "../apps/metaverse/lib/campus-screen";

describe("Campus fullscreen requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function browser() {
    const root = { dataset: {}, requestFullscreen: vi.fn(async () => {}) };
    const doc = {
      documentElement: root,
      fullscreenEnabled: true,
      fullscreenElement: null as object | null,
    };
    const userActivation = { isActive: true };
    vi.stubGlobal("document", doc);
    vi.stubGlobal("navigator", { userActivation });
    return { root, doc, userActivation };
  }

  it("keeps the viewport layout when the API is disabled or activation expires", () => {
    const { root, doc, userActivation } = browser();
    doc.fullscreenEnabled = false;
    requestCampusFullscreen();
    doc.fullscreenEnabled = true;
    userActivation.isActive = false;
    requestCampusFullscreen();
    expect(root.requestFullscreen).not.toHaveBeenCalled();
    expect(root.dataset).toEqual({});
  });

  it("leaves an existing fullscreen session alone", () => {
    const { root, doc } = browser();
    doc.fullscreenElement = root;
    requestCampusFullscreen();
    expect(root.requestFullscreen).not.toHaveBeenCalled();
    expect(root.dataset).toEqual({});
  });

  it("allows a new attempt after the browser denies the first request", async () => {
    const { root } = browser();
    root.requestFullscreen.mockRejectedValueOnce(new Error("Denied"));
    requestCampusFullscreen();
    await vi.waitFor(() => expect(root.dataset).toEqual({}));
    requestCampusFullscreen();
    expect(root.requestFullscreen).toHaveBeenCalledTimes(2);
    expect(root.dataset).toHaveProperty("fpFullscreen");
  });
});

describe("Finplay campus", () => {
  it.each([
    [390, 844],
    [844, 390],
    [1440, 900],
    [3440, 1080],
    [480, 1920],
  ])("keeps the camera and minimap aligned at %i x %i", (width, height) => {
    const view = campusViewport(width, height, true);
    expect(view.width).toBeLessThanOrEqual(WORLD_WIDTH);
    expect(view.height).toBeLessThanOrEqual(WORLD_HEIGHT);
    expect(view.width * view.density).toBeCloseTo(width, -1);
    expect(view.height * view.density).toBeCloseTo(height, -1);
    const { mini } = view;
    const rect = { left: 18, top: 42, width, height };
    const center = campusCoordinates(
      view,
      rect,
      rect.left + width / 2,
      rect.top + height / 2,
    );
    expect(center.vx).toBeCloseTo(view.width / 2);
    expect(center.vy).toBeCloseTo(view.height / 2);
    expect(center.mapPoint).toBeNull();
    const { mapPoint } = campusCoordinates(
      view,
      rect,
      rect.left + ((mini.x + mini.width / 4) * width) / view.width,
      rect.top + ((mini.y + mini.height / 2) * height) / view.height,
    );
    expect(mapPoint?.x).toBeCloseTo(WORLD_WIDTH / 4);
    expect(mapPoint?.y).toBeCloseTo(WORLD_HEIGHT / 2);
  });
  it("restores the original viewport when leaving fullscreen", () => {
    expect(campusViewport(320, 200, false)).toMatchObject({
      width: 960,
      height: 600,
      density: 1,
      mini: { width: 172, height: 114 },
    });
  });

  it("targets the painted roofs, signs and entrance tiles without changing walk triggers", () => {
    for (const { id, rect, triggerRect } of TOWN_ZONES) {
      const x = rect.x + rect.width / 2;
      const y = triggerRect.y + triggerRect.height / 2;
      expect(campusZoneAt(x, y)?.id).toBe(id);
      expect(detectActiveZone({ x, y })).toBe(id);
      if (id === "ox_plaza") continue;
      const upper = rect.y < 500;
      expect(campusZoneAt(x, upper ? 41 : 750)?.id).toBe(id);
      expect(campusZoneAt(x, upper ? 78 : 835)?.id).toBe(id);
      expect(detectActiveZone({ x, y: upper ? 78 : 835 })).toBeNull();
    }
  });

  it("keeps the pitch, stairs and all discovery points outside building hit targets", () => {
    const stairs = CAMPUS_STAIRCASES.map(({ rect }) => ({
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
    }));
    for (const { x, y } of [PLAYER_SPAWN, ...stairs, ...TOWN_DISCOVERY_SPOTS]) {
      expect(campusZoneAt(x, y)).toBeUndefined();
    }
  });

  it("clips foreground shapes only when the character is behind them", () => {
    const pixels = new Uint8ClampedArray(WORLD_WIDTH * WORLD_HEIGHT);
    const c = {
      beginPath: vi.fn(),
      rect: vi.fn(),
      clip: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    };
    const pen = c as unknown as CanvasRenderingContext2D;
    const art = {} as HTMLImageElement;
    const offset = 4 * ((100 * WORLD_WIDTH) / 2 + 60);
    pixels[offset] = pixels[offset + 4] = 39; // ground Y = 234
    drawCampusForeground(pen, art, pixels, 120, 242, 0, false);
    expect(c.drawImage).not.toHaveBeenCalled();
    drawCampusForeground(pen, art, pixels, 120, 210, 0, true);
    expect(c.rect).toHaveBeenCalledWith(120, 200, 4, 2);
    expect(c.drawImage).toHaveBeenCalledTimes(1);
    expect(c.restore).toHaveBeenCalledTimes(1);
  });
});
