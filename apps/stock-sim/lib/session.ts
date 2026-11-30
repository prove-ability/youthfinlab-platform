import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { User } from "./auth";

const SESSION_COOKIE_NAME = "guests_session";

function signature(payload: string) {
  const secret = process.env.SESSION_SECRET || process.env.DATABASE_URL;
  if (!secret) throw new Error("Session signing key unavailable");
  return createHmac("sha256", secret)
    .update("stock-sim/session/v1:" + payload)
    .digest("hex");
}

export async function createSession(user: User) {
  const cookieStore = await cookies();
  const payload = JSON.stringify({ user, expires: Date.now() + 7 * 86400000 });
  const sessionData = JSON.stringify({ payload, mac: signature(payload) });

  cookieStore.set(SESSION_COOKIE_NAME, sessionData, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  });
}

export async function getSession(): Promise<User | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

  if (!sessionCookie) {
    return null;
  }

  try {
    const { payload, mac } = JSON.parse(sessionCookie.value);
    if (
      typeof payload !== "string" ||
      typeof mac !== "string" ||
      !/^[0-9a-f]{64}$/.test(mac)
    )
      return null;
    if (
      !timingSafeEqual(
        Buffer.from(mac, "hex"),
        Buffer.from(signature(payload), "hex"),
      )
    )
      return null;
    const { user, expires } = JSON.parse(payload);
    return expires > Date.now() ? user : null;
  } catch {
    return null;
  }
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
