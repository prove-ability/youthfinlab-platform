// Run the performance portion with dist-check/index.html?motion=390.
// One iframe only; no pixel readback or console output in the timed interval.
export async function checkSculptureMotion(
  frame: HTMLIFrameElement,
  measure = false,
) {
  const win = frame.contentWindow!;
  const doc = win.document;
  const canvas = doc.querySelector<HTMLCanvasElement>(".sculpture canvas")!;
  const output = doc.querySelector<HTMLOutputElement>(".sculpture output")!;
  const next = doc.querySelector<HTMLButtonElement>(
    '[aria-label="다음 그래픽"]',
  )!;
  const previous = doc.querySelector<HTMLButtonElement>(
    '[aria-label="이전 그래픽"]',
  )!;
  const reduced = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const modes = ["LOOP", "FLOW", "WAVE"];
  let mode = 0;
  const assert = (ok: unknown, message: string) => {
    if (!ok) throw Error("sculpture: " + message);
  };
  const moving = () => canvas.hasAttribute("data-turning");
  const raf = () =>
    new Promise<number>((resolve) => win.requestAnimationFrame(resolve));
  const settled = async () => {
    const deadline = win.performance.now() + 10000;
    while (moving()) {
      assert(win.performance.now() < deadline, "settle timeout");
      await raf();
    }
    assert(canvas.width === 1200 && canvas.height === 1080, "final resolution");
  };
  const click = (direction: number) => {
    (direction === 1 ? next : previous).click();
    mode = (mode + direction + 3) % 3;
    assert(output.textContent?.includes(modes[mode]), "caption after click");
    assert(moving() === !reduced, "reduced motion / turning state");
    if (!reduced)
      assert(canvas.dataset.turning === String(direction), "direction");
  };
  const assertMovingFrame = async () => {
    await raf();
    assert(
      moving() && canvas.width === (canvas.clientWidth < 400 ? 540 : 720),
      "expected rendered intermediate frame",
    );
  };
  const snapshot = () => canvas.toDataURL();

  // CanvasGradient must follow the transform at paint time, including resize.
  // Compare a cached gradient with a fresh gradient at the same new position.
  const probe = doc.createElement("canvas");
  probe.width = 80;
  probe.height = 20;
  const ctx = probe.getContext("2d")!;
  const makeGradient = () => {
    const g = ctx.createLinearGradient(0, 0, 20, 0);
    g.addColorStop(0, "hsl(232, 100%, 70%)");
    g.addColorStop(1, "#080a72");
    return g;
  };
  const cached = makeGradient();
  ctx.fillStyle = cached;
  ctx.fillRect(0, 0, 20, 20);
  const reference = ctx.getImageData(0, 0, 20, 20).data;
  probe.width = 100; // resets the context, just like animation resolution changes
  ctx.translate(30, 0);
  ctx.fillStyle = cached;
  ctx.fillRect(0, 0, 20, 20);
  const reused = ctx.getImageData(30, 0, 20, 20).data;
  ctx.translate(30, 0);
  ctx.fillStyle = makeGradient();
  ctx.fillRect(0, 0, 20, 20);
  const fresh = ctx.getImageData(60, 0, 20, 20).data;
  assert(
    reference.every((v, i) => Math.abs(v - reused[i]) <= 1) &&
      fresh.every((v, i) => Math.abs(v - reused[i]) <= 1),
    "gradient translation or reuse after resize",
  );
  assert(
    reference[0] !== reference[19 * 4] ||
      reference[1] !== reference[19 * 4 + 1],
    "gradient must not be flat",
  );

  // All settled states must be distinct and deterministic within this engine.
  assert(output.textContent?.includes("LOOP"), "initial mode");
  await settled();
  const images = [snapshot()];
  assert(images[0].length > 20000, "initial image");
  for (let i = 1; i < 3; i++) {
    click(1);
    if (!reduced) await assertMovingFrame();
    await settled();
    images.push(snapshot());
  }
  assert(new Set(images).size === 3, "three distinct final images");
  click(1);
  await settled();
  assert(snapshot() === images[mode], "wrap forward");
  // Real interruption: allow a frame between clicks, not a single JS task.
  for (const direction of [1, -1, -1, 1, 1, 1, -1, 1, -1, -1, 1, -1]) {
    click(direction);
    if (!reduced) {
      await assertMovingFrame();
      await raf();
      assert(moving(), "interruption occurred before settle");
    }
  }
  await settled();
  const final = snapshot();
  assert(final === images[mode], "last requested mode wins");
  await raf();
  await raf();
  assert(!moving() && snapshot() === final, "no stale animation callback");

  if (!measure || reduced) return null;
  const percentile = (samples: number[], p: number) => {
    const sorted = samples.slice().sort((a, b) => a - b);
    return sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)];
  };
  const idle: number[] = [];
  let last = await raf();
  for (let i = 0; i < 30; i++) {
    const now = await raf();
    idle.push(now - last);
    last = now;
  }
  const idleMedianMs = percentile(idle, 0.5);
  const runs = [];
  for (let i = 0; i < 6; i++) {
    const started = win.performance.now();
    click(i % 2 === 0 ? 1 : -1);
    const deltas: number[] = [];
    let lastFrame = started;
    let firstFrameMs: number | null = null;
    do {
      const now = await raf();
      // RAF timestamp can slightly precede the event timestamp.
      const gap = Math.max(0, now - lastFrame);
      if (firstFrameMs === null) {
        firstFrameMs = win.performance.now() - started;
      } else deltas.push(gap);
      lastFrame = now;
      assert(win.performance.now() - started < 10000, "performance timeout");
    } while (moving());
    const elapsedMs = win.performance.now() - started;
    assert(deltas.length > 0, "no intermediate performance samples");
    runs.push({
      frames: deltas.length + 1,
      firstFrameMs,
      elapsedMs,
      p95Ms: percentile(deltas, 0.95),
      maxMs: Math.max(...deltas),
      over50ms: deltas.filter((ms) => ms > 50).length,
      missedVsync: deltas.reduce(
        (n, ms) => n + Math.max(0, Math.round(ms / idleMedianMs) - 1),
        0,
      ),
    });
    await raf();
    await raf();
  }
  return {
    viewport: win.innerWidth,
    devicePixelRatio: win.devicePixelRatio,
    idleMedianMs,
    runs,
  };
}
