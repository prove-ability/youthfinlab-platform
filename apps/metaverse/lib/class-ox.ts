import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { z } from "zod";
import { OX_DURATION_MS } from "./ox-timer";

const roundSchema = z.object({
  id: z.string().uuid(),
  readyAt: z.number().int().positive(),
  signature: z.string().length(43),
});

export type ClassOxRound = z.infer<typeof roundSchema>;

// A receipt contains no answer. Bind the deadline and attempt ID to this
// student's question without storing unfinished rounds in the reporting tables.
function sign(profileId: string, quizId: string, id: string, readyAt: number) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET is not configured");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["class-ox-v1", profileId, quizId, id, readyAt]))
    .digest("base64url");
}

export function issueClassOxRound(profileId: string, quizId: string): ClassOxRound {
  const id = randomUUID();
  const readyAt = Date.now() + OX_DURATION_MS;
  return { id, readyAt, signature: sign(profileId, quizId, id, readyAt) };
}

export function validClassOxRound(round: unknown, profileId: string, quizId: string) {
  const parsed = roundSchema.safeParse(round);
  if (!parsed.success) return false;
  const { id, readyAt, signature } = parsed.data;
  const age = Date.now() - readyAt;
  if (age < 0 || age > 60 * 60_000) return false;
  const expected = Buffer.from(sign(profileId, quizId, id, readyAt));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
