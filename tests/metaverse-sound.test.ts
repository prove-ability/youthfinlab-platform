import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

function audioDevice(legacy = false) {
  const created: (AudioContextOptions | undefined)[] = [];
  const start = vi.fn();
  class Device {
    currentTime = 0;
    constructor(options?: AudioContextOptions) {
      created.push(options);
      if (legacy && options) throw new Error("unsupported sample rate");
    }
    createOscillator() {
      return { frequency: { setValueAtTime() {} }, connect() {}, start, stop() {} };
    }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
  }
  vi.stubGlobal("window", legacy ? { webkitAudioContext: Device } : { AudioContext: Device });
  return { created, start };
}

describe("campus sound effects", () => {
  it("prepares after paint and unlocks a suspended device on one gesture", async () => {
    vi.useFakeTimers();
    const created = vi.fn();
    const resume = vi.fn().mockResolvedValue(undefined);
    const browser = Object.assign(new EventTarget(), {
      AudioContext: class {
        state = "suspended";
        resume = resume;
        constructor() { created(); }
      },
      navigator: { userActivation: { hasBeenActive: false } },
      requestAnimationFrame: (fn: () => void) => setTimeout(fn, 16),
      cancelAnimationFrame: clearTimeout, setTimeout, clearTimeout,
      localStorage: { getItem: () => "1" },
    });
    vi.stubGlobal("window", browser);
    const { prepareSoundEffects, playSoundEffect } = await import("../apps/metaverse/lib/sound-fx");
    const cleanup = prepareSoundEffects();
    vi.runAllTimers();
    playSoundEffect("speed_boost");
    expect(created).not.toHaveBeenCalled();
    browser.navigator.userActivation.hasBeenActive = true;
    browser.dispatchEvent(new Event("pointerup"));
    browser.dispatchEvent(new Event("click"));
    expect(created).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(created).toHaveBeenCalledTimes(1);
    expect(resume).not.toHaveBeenCalled();
    browser.dispatchEvent(new Event("keydown"));
    browser.dispatchEvent(new Event("click"));
    expect(resume).toHaveBeenCalledTimes(1);
    cleanup?.();
  });

  it("skips muted users and cancels pending setup on exit", async () => {
    vi.useFakeTimers();
    const create = vi.fn();
    const browser = Object.assign(new EventTarget(), {
      AudioContext: class { constructor() { create(); } },
      navigator: { userActivation: { hasBeenActive: true } },
      requestAnimationFrame: (fn: () => void) => setTimeout(fn, 16),
      cancelAnimationFrame: clearTimeout, setTimeout, clearTimeout,
      localStorage: { getItem: () => "0" },
    });
    vi.stubGlobal("window", browser);
    const { prepareSoundEffects } = await import("../apps/metaverse/lib/sound-fx");
    expect(prepareSoundEffects()).toBeUndefined();
    browser.localStorage.getItem = () => "1";
    const cleanup = prepareSoundEffects();
    vi.advanceTimersByTime(16);
    cleanup?.();
    vi.runAllTimers();
    expect(create).not.toHaveBeenCalled();
  });

  it("creates one context lazily and reuses it for the speed pad and quiz", async () => {
    const { created, start } = audioDevice();
    const { playSoundEffect } = await import("../apps/metaverse/lib/sound-fx");
    playSoundEffect("speed_boost", false);
    expect(created).toEqual([]);
    playSoundEffect("speed_boost");
    expect(start).toHaveBeenCalled();
    playSoundEffect("quiz_correct");
    expect(created).toEqual([{ sampleRate: 48_000 }]);
  });

  it("reuses the default-rate fallback on legacy WebKit", async () => {
    const { created, start } = audioDevice(true);
    const { playSoundEffect } = await import("../apps/metaverse/lib/sound-fx");
    playSoundEffect("speed_boost");
    playSoundEffect("jump");
    expect(created).toEqual([{ sampleRate: 48_000 }, undefined]);
    expect(start).toHaveBeenCalled();
  });

  it("continues silently when the audio device is unavailable", async () => {
    vi.stubGlobal("window", {});
    const { playSoundEffect } = await import("../apps/metaverse/lib/sound-fx");
    expect(() => playSoundEffect("speed_boost")).not.toThrow();
    vi.stubGlobal("window", { AudioContext: class { constructor() { throw new Error("offline"); } } });
    expect(() => playSoundEffect("speed_boost")).not.toThrow();
  });
});
