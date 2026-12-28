export const SPRINT_MS = 2600;
export type SprintState = "idle" | "ready" | "running";

// Use the same animation clock for movement and the HUD. Remaining on a pad
// holds a single charge, and only leaving the pad starts its countdown.
export class CampusBoost {
  private state: SprintState = "idle";
  private until = 0;

  active(now: number) {
    return this.state === "ready" || now < this.until;
  }

  // Publish transitions only, never an update per frame or per timer tick.
  update(now: number, onPad: boolean, disabled: boolean): SprintState | undefined {
    if (disabled) return;
    const next = onPad ? "ready" : this.active(now) ? "running" : "idle";
    if (next === this.state) return;
    if (next === "running") this.until = now + SPRINT_MS;
    this.state = next;
    return next;
  }
}
