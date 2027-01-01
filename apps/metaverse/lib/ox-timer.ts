import type { Point2D } from "@repo/utils/metaverse";

export const OX_DURATION_MS = 20_000;
export const OX_REVIEW_MS = 4_000;
export const OX_RECOVERY_MS = 60 * 60_000;

// The deadline, rather than the number of callbacks, determines the result.
// When a tab wakes late, keep the last position seen before the buzzer.
export class OxTimer {
  readonly deadline: number;

  constructor(start: number, public position: Point2D) {
    this.deadline = start + OX_DURATION_MS;
  }

  onPadChange(now: number, position: Point2D) {
    if (now < this.deadline) this.position = position;
  }

  remaining(now: number) {
    return Math.max(0, Math.ceil((this.deadline - now) / 1000));
  }
}
