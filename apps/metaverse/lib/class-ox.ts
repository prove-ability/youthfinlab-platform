import "server-only";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { signOxSelection } from "./ox-receipt";
import { OX_RECOVERY_MS } from "./ox-timer";

const roundSchema = z.object({
  id: z.string().uuid(),
  readyAt: z.number().int().positive(),
  livePad: z.enum(["O", "X"]).nullable(),
  liveAnswer: z.enum(["O", "X"]),
  liveExplanation: z.string().max(2000),
  baseReward: z.number().int().nonnegative(),
  signature: z.string().length(43),
}).strict();

export type ClassOxRound = z.infer<typeof roundSchema>;

export function validClassOxRound(round: unknown, profileId: string, quizId: string) {
  const parsed = roundSchema.safeParse(round);
  if (!parsed.success) return false;
  const { readyAt, signature } = parsed.data;
  const age = Date.now() - readyAt;
  if (age < 0 || age > OX_RECOVERY_MS) return false;
  const expected = Buffer.from(signOxSelection(process.env.SESSION_SECRET ?? "", profileId, quizId, parsed.data));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
