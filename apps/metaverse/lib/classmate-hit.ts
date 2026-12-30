// Keep the ground position for smoothing and speech bubbles. Only the tap
// target follows the artwork, which may switch between a body and a portrait.
export function classmateFrame(x: number, y: number, city: boolean) {
  return { x, y, hitY: y - (city ? 35 : 21), radius: 29, scaleY: 0.68 };
}

export type ClassmateFrame = ReturnType<typeof classmateFrame>;

export function setPortraitTarget(frame: ClassmateFrame, top: number, side: number) {
  frame.hitY = top + side / 2;
  frame.radius = side / 2;
  frame.scaleY = 1;
}

export function findClassmateAt(frames: ReadonlyMap<string, ClassmateFrame>, x: number, y: number) {
  let nearest = Infinity;
  let match: string | undefined;
  for (const [id, frame] of frames) {
    const dx = x - frame.x;
    if (Math.abs(dx) >= frame.radius) continue;
    const dy = (y - frame.hitY) * frame.scaleY;
    const distance = dx * dx + dy * dy;
    if (distance < frame.radius * frame.radius && distance < nearest) {
      nearest = distance;
      match = id;
    }
  }
  return match;
}
