export type PadDirection = "up" | "down" | "left" | "right";

// Korean IMEs may send ㅈ/ㅁ/ㄴ/ㅇ/ㄷ or "Process" even outside a text field.
export function campusKey({ code, key }: Pick<KeyboardEvent, "code" | "key">) {
  return /^Key[WASDE]$/.test(code) ? code.slice(3).toLowerCase() : key.toLowerCase();
}

// The two empty corners above ← and → also steer horizontally during a slide.
export function padDirectionAt(
  bounds: Pick<DOMRect, "left" | "top" | "width" | "height">,
  x: number,
  y: number,
): PadDirection {
  if (x < bounds.left + bounds.width / 3) return "left";
  if (x > bounds.left + (2 * bounds.width) / 3) return "right";
  return y < bounds.top + bounds.height / 2 ? "up" : "down";
}

export class CampusPad {
  private held = new Map<number | "keyboard", PadDirection>();
  private direction = { dx: 0, dy: 0 };
  private stepLeft = 0;
  private tap?: { dx: number; dy: number; stride: number };

  has(pointer: number) {
    return this.held.has(pointer);
  }

  update(pointer: number | "keyboard", direction?: PadDirection) {
    if (this.held.get(pointer) === direction) return;
    // Only a single, stationary finger can tap. Sliding, a second finger or
    // keyboard activation replaces the gesture with ordinary held input.
    this.tap = undefined;
    this.stepLeft = !this.held.size && direction && pointer !== "keyboard" ? 16 : 0;
    if (direction) this.held.set(pointer, direction);
    else this.held.delete(pointer);

    const active = new Set(this.held.values());
    this.direction = {
      dx: Number(active.has("right")) - Number(active.has("left")),
      dy: Number(active.has("down")) - Number(active.has("up")),
    };
    return this.direction;
  }

  release(pointer: number) {
    if (!this.held.has(pointer)) return;
    const tap = this.stepLeft > 0 ? { ...this.direction, stride: this.stepLeft } : undefined;
    const next = this.update(pointer);
    this.tap = tap;
    return next;
  }

  // A press and release can both land between frames. Finish at most one
  // short step on the next frame, deducting movement already made while held.
  sample(stride: number, keyboardActive: boolean) {
    const tap = this.tap;
    this.tap = undefined;
    if (keyboardActive) {
      this.stepLeft = 0;
      return;
    }
    if (tap) return tap;
    if (!this.direction.dx && !this.direction.dy) return;
    this.stepLeft = Math.max(0, this.stepLeft - stride);
    return { ...this.direction, stride };
  }

  clear() {
    this.tap = undefined;
    this.stepLeft = 0;
    if (!this.held.size) return;
    this.held.clear();
    this.direction = { dx: 0, dy: 0 };
    return this.direction;
  }
}
