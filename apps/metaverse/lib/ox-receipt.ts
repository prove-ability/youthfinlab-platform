import { createHmac } from "node:crypto";
import type { ClassOxRound } from "./class-ox";

// Used only by the classroom Worker and the authenticated grading action.
// The signed pad is the room's final selection, never a browser-provided position.
export function signOxSelection(secret: string, profileId: string, quizId: string,
  { id, readyAt, livePad, liveAnswer, liveExplanation, baseReward }: Omit<ClassOxRound, "signature">) {
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET is not configured");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["teacher-ox-v1", profileId, quizId, id, readyAt, livePad,
      liveAnswer, liveExplanation, baseReward]))
    .digest("base64url");
}
