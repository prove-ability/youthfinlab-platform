import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Use the real rigs and queue. Only the browser frame clock and GPU are simulated.
async function studio(beforeFrame?: (id: number) => void) {
  vi.resetModules();
  const api = await import("../apps/metaverse/lib/character-3d");
  const deps = await api.loadThreeCharacterDeps();
  const frames = new Map<number, () => void>();
  let scheduled = 0;
  let alive = 0;
  const drawn: number[] = [];
  const canvas = Object.assign(new EventTarget(), {
    getContext: () => ({ isContextLost: () => false }),
    toDataURL: () => "data:image/png," + drawn.length,
  });
  vi.stubGlobal("document", Object.assign(new EventTarget(), { createElement: () => canvas }));
  vi.stubGlobal("requestAnimationFrame", (tick: () => void) => {
    const id = ++scheduled;
    frames.set(id, tick);
    queueMicrotask(() => {
      beforeFrame?.(id);
      frames.get(id)?.();
      frames.delete(id);
    });
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  Object.assign(deps, {
    THREE: {
      ...deps.THREE,
      WebGLRenderer: class {
        domElement = canvas;
        getContext = canvas.getContext;
        setSize() {}
        render() { drawn.push(alive); }
        dispose() {}
      },
      PMREMGenerator: class {
        fromScene() { return { texture: null, dispose() {} }; }
        dispose() {}
      },
    },
  });
  const build = deps.buildAvatar;
  const builds = vi.spyOn(deps, "buildAvatar").mockImplementation((params) => {
    const rig = build(params);
    alive++;
    const release = rig.dispose;
    rig.dispose = () => { alive--; release(); };
    return rig;
  });
  const color = (i: number) => "#" + (0x123450 + i).toString(16);
  const load = (i: number, signal?: AbortSignal) =>
    api.renderCharacterThumbnail3D(color(i), {}, signal, "campus");
  const cached = (i: number) => api.getCachedCharacterThumbnail(color(i), {}, "campus");
  return { api, load, cached, canvas, builds, drawn, alive: () => alive };
}

describe("Campus thumbnails", () => {
  it("keeps a full class independent of detailed cards and frees the last rig even on a cache hit", async () => {
    const { api, load, cached, builds, drawn, alive } = await studio();
    const card = await api.renderCharacterThumbnail3D("#123450");
    expect(card).toBeTruthy();
    const batch = Array.from({ length: 100 }, (_, i) => load(i));
    const urls = await Promise.all([...batch, load(0)]);
    expect(urls.every(Boolean)).toBe(true);
    expect(builds).toHaveBeenCalledTimes(101);
    expect(builds.mock.calls[0]![0].detail).toBe(true);
    expect(builds.mock.calls.slice(1).every(([args]) => args.detail === false)).toBe(true);
    expect(drawn.slice(0, 4)).toEqual([1, 1, 2, 2]);
    expect(Math.max(...drawn)).toBe(2);
    expect(alive()).toBe(0);
    for (let i = 0; i < 100; i++) expect(cached(i)).toBe(urls[i]);
    expect(api.getCachedCharacterThumbnail("#123450")).toBe(card);
    await Promise.all(Array.from({ length: 12 }, (_, i) => load(i + 100)));
    expect(cached(0)).toBe(urls[0]);
    await load(112);
    expect(cached(1)).toBeNull();
    expect(cached(0)).toBe(urls[0]);
  });

  it.each(["abort", "context lost", "hidden"])("releases the retained rig immediately on %s", async (reason) => {
    const { load, canvas, alive } = await studio();
    const stop = new AbortController();
    const first = load(1, stop.signal);
    const second = load(2, stop.signal);
    await first;
    expect(alive()).toBe(1);
    if (reason === "context lost") canvas.dispatchEvent(new Event("webglcontextlost"));
    else if (reason === "hidden") document.dispatchEvent(new Event("visibilitychange"));
    else stop.abort();
    expect(alive()).toBe(0);
    stop.abort();
    expect(await second).toBeNull();
    expect(await load(3)).toBeTruthy();
    expect(alive()).toBe(0);
  });

  it("drains a cancelled frame and releases both rigs on an encoder failure", async () => {
    const stop = new AbortController();
    const { load, canvas, alive, builds } = await studio((id) => {
      if (id === 2) stop.abort();
    });
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    const [first, cancelled] = await Promise.all([load(1), load(2, stop.signal)]);
    expect(first).toBeTruthy();
    expect(cancelled).toBeNull();
    expect(cancel).toHaveBeenCalledWith(2);
    expect(builds).toHaveBeenCalledTimes(1);
    expect(alive()).toBe(0);
    const good = load(3);
    const failed = load(4);
    await good;
    vi.spyOn(canvas, "toDataURL").mockImplementationOnce(() => { throw Error("encoding failed"); });
    expect(await failed).toBeNull();
    expect(alive()).toBe(0);
    expect(await load(4)).toBeTruthy();
  });
});
