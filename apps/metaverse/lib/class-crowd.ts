import { clearCampusPath, detectOxPad, OX_PAD_O, OX_PAD_X, type ClassmatePresenceDto, type Point2D } from "@repo/utils/metaverse";

// Display only. Never snap the local player, alter quiz positions, or move a
// remote avatar across an answer boundary to make room for another player.
export function spreadCrowd(players: readonly ClassmatePresenceDto[], me: Point2D) {
  const occupied = new Set<string>();
  const cell = (p: Point2D) => Math.round(p.x / 36) + ":" + Math.round(p.y / 32);
  occupied.add(cell(me));
  return players.map(player => {
    const key = cell(player);
    if (!occupied.has(key)) {
      occupied.add(key);
      return player;
    }
    const answer = detectOxPad(player);
    const pad = answer === "O" ? OX_PAD_O : OX_PAD_X;
    let best = Infinity;
    let point: Point2D | undefined;
    if (answer) {
      for (let col = 0; col < 11; col++) {
        for (let row = 0; row < 10; row++) {
          const p = { x: pad.x + 20 + col * 40, y: pad.y + 16 + row * 32 };
          const d = (p.x - player.x) ** 2 + (p.y - player.y) ** 2;
          if (d < best && !occupied.has(cell(p))) {
            best = d;
            point = p;
          }
        }
      }
    } else {
      for (let i = 1; i <= 150; i++) {
        const r = 36 * Math.sqrt(i * 0.7);
        const p = { x: player.x + Math.cos(i * 2.4) * r, y: player.y + Math.sin(i * 2.4) * r };
        if (p.x < 16 || p.x > 1904 || p.y < 72 || p.y > 1264 ||
            occupied.has(cell(p)) || detectOxPad(p) || !clearCampusPath(player, p)) continue;
        point = p;
        break;
      }
    }
    if (!point) return player;
    occupied.add(cell(point));
    return { ...player, ...point };
  });
}
