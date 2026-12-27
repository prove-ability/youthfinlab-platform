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

  has(pointer: number) {
    return this.held.has(pointer);
  }

  update(pointer: number | "keyboard", direction?: PadDirection) {
    if (this.held.get(pointer) === direction) return;
    if (direction) this.held.set(pointer, direction);
    else this.held.delete(pointer);

    const active = new Set(this.held.values());
    return {
      dx: Number(active.has("right")) - Number(active.has("left")),
      dy: Number(active.has("down")) - Number(active.has("up")),
    };
  }

  clear() {
    if (!this.held.size) return;
    this.held.clear();
    return { dx: 0, dy: 0 };
  }
}
