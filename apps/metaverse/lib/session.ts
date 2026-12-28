import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import type { MetaverseSessionUser } from "./auth";
import { membershipQuery } from "./class-access";

const SESSION_COOKIE_NAME = "metaverse_session";

const sessionUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  loginId: z.string().min(1),
  classId: z.string().min(1),
});

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET env var is missing or too short (min 32 chars)",
    );
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

function encode(user: MetaverseSessionUser): string {
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(value: string): MetaverseSessionUser | null {
  const dotIndex = value.lastIndexOf(".");
  if (dotIndex === -1) return null;

  const payload = value.slice(0, dotIndex);
  const receivedSig = value.slice(dotIndex + 1);
  const expectedSig = sign(payload);

  try {
    if (
      !timingSafeEqual(Buffer.from(receivedSig), Buffer.from(expectedSig))
    ) {
      return null;
    }
  } catch {
    return null;
  }

  try {
    const parsed = sessionUserSchema.safeParse(
      JSON.parse(Buffer.from(payload, "base64url").toString("utf8")),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function createSession(user: MetaverseSessionUser) {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, encode(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
}

// Use only for queries that enforce activeClassMember in the same round trip.
export async function getSignedSession(): Promise<MetaverseSessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (!sessionCookie) {
    return null;
  }

  return decode(sessionCookie.value);
}

export async function getSession(): Promise<MetaverseSessionUser | null> {
  const user = await getSignedSession();
  if (!user) return null;
  const [member] = await membershipQuery(user);
  return member ? user : null;
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
