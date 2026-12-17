import { test } from "node:test";
import assert from "node:assert/strict";
import { mountSculpture } from "../src/ui/sculpture.ts";

// Deterministic control-flow/call-count tests. The browser fixture separately
// checks the pixels, real CanvasGradient transforms and frame intervals.
function fixture(legacy = false) {
  const restored: (() => void)[] = [];
  function install(name: string, value: unknown) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    restored.push(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  let clock = 0,
    nextId = 0,
    gradients = 0,
    ellipses = 0;
  const pending = new Map<number, FrameRequestCallback>();
  const canvas = {
    width: 1200,
    height: 1080,
    clientWidth: 350,
    dataset: {} as Record<string, string>,
    getContext: () => context,
  };
  const noop = () => {};
  const context = {
    canvas,
    clearRect: noop,
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    rotate: noop,
    beginPath: noop,
    fill: noop,
    stroke: noop,
    ellipse: (...args: number[]) => {
      assert.ok(args.every(Number.isFinite), "finite ellipse");
      ellipses++;
    },
    createLinearGradient: () => {
      gradients++;
      return { addColorStop: noop };
    },
  };
  const buttons = [{ onclick: noop }, { onclick: noop }];
  const caption = { hidden: true, querySelectorAll: () => buttons };
  const output = { textContent: "01 / 03　 LOOP" };
  let change: () => void = noop;
  const reduced = {
    matches: false,
    addListener: (listener: () => void) => {
      change = listener;
    },
    addEventListener: legacy
      ? undefined
      : (_event: string, listener: () => void) => {
          change = listener;
        },
  };
  install("document", {
    querySelector: (selector: string) =>
      (
        ({
          ".sculpture canvas": canvas,
          ".sculpture figcaption": caption,
          ".sculpture output": output,
        }) as Record<string, unknown>
      )[selector],
  });
  install("performance", { now: () => clock });
  install("matchMedia", () => reduced);
  install("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pending.set(++nextId, callback);
    return nextId;
  });
  install("cancelAnimationFrame", (id: number) => pending.delete(id));
  return {
    canvas,
    caption,
    output,
    pending,
    gradients: () => gradients,
    ellipses: () => ellipses,
    next: () => buttons[1].onclick(),
    previous: () => buttons[0].onclick(),
    advance(ms: number) {
      clock += ms;
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) callback(clock);
    },
    reduce(value: boolean) {
      reduced.matches = value;
      change();
    },
    restore() {
      for (const undo of restored.reverse()) undo();
    },
  };
}

test("sculpture: 320 discs per frame; cache bounds and final resolution", () => {
  const f = fixture();
  try {
    mountSculpture();
    assert.equal(f.ellipses(), 320);
    assert.equal(f.gradients(), 320);
    f.next();
    for (let i = 0; i < 45; i++) {
      const before = f.ellipses();
      f.advance(16);
      assert.equal(f.ellipses() - before, 320);
      assert.equal(f.pending.size, 1);
    }
    assert.equal(f.canvas.width, 540);
    // This transition stays inside the gradient cache range.
    assert.ok(f.gradients() - 320 <= 512);
    f.advance(48);
    assert.equal(f.canvas.width, 1200);
    assert.equal(f.canvas.height, 1080);
    assert.equal(f.pending.size, 0);
    assert.equal(f.canvas.dataset.turning, undefined);
    assert.match(f.output.textContent, /FLOW/);
  } finally {
    f.restore();
  }
});

test("sculpture: retarget mid-motion without stale callbacks", () => {
  const f = fixture();
  try {
    mountSculpture();
    for (let i = 0; i < 12; i++) {
      if (i % 2 === 0) f.next();
      else f.previous();
      f.advance(32);
      assert.equal(f.pending.size, 1);
      assert.ok(f.canvas.dataset.turning);
    }
    f.advance(760);
    assert.equal(f.pending.size, 0);
    assert.equal(f.canvas.width, 1200);
    assert.match(f.output.textContent, /LOOP/);
    const last = f.ellipses();
    f.advance(100);
    assert.equal(f.ellipses(), last);
  } finally {
    f.restore();
  }
});

for (const legacy of [false, true]) {
  test(
    "sculpture: reduced-motion change " + (legacy ? "legacy" : "modern"),
    () => {
      const f = fixture(legacy);
      try {
        mountSculpture();
        assert.equal(f.caption.hidden, false);
        f.next();
        f.advance(100);
        f.reduce(true);
        assert.equal(f.pending.size, 0);
        assert.equal(f.canvas.width, 1200);
        assert.match(f.output.textContent, /FLOW/);
        f.next();
        assert.equal(f.pending.size, 0);
        assert.match(f.output.textContent, /WAVE/);
        f.reduce(false);
        f.next();
        assert.equal(f.pending.size, 1);
        f.advance(760);
        assert.match(f.output.textContent, /LOOP/);
      } finally {
        f.restore();
      }
    },
  );
}
