import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
}));

describe("Metaverse HMAC Session Cookie Security", () => {
  const originalSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    cookieJar.clear();
    process.env.SESSION_SECRET = "metaverse-test-hmac-secret-at-least-32-bytes";
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = originalSecret;
    }
  });

  it("signs, verifies, and rejects tampered session cookies", async () => {
    // Load the real session module bypassing vitest alias for @/lib/session
    const mod = await import("../apps/metaverse/lib/session");
    const sampleUser = {
      id: "guest-1",
      name: "지우",
      loginId: "mv_1",
      classId: "class-1",
    };

    await mod.createSession(sampleUser);
    const rawCookie = cookieJar.get("metaverse_session");
    expect(rawCookie).toBeDefined();
    expect(rawCookie).toContain(".");

    const restored = await mod.getSignedSession();
    expect(restored).toEqual(sampleUser);

    // Payload tampering must fail HMAC verification
    const [payload, sig] = rawCookie!.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({ ...sampleUser, id: "guest-other" }),
    ).toString("base64url");
    cookieJar.set("metaverse_session", `${forgedPayload}.${sig}`);
    expect(await mod.getSession()).toBeNull();

    // Signature tampering must fail
    cookieJar.set("metaverse_session", `${payload}.invalid_signature`);
    expect(await mod.getSession()).toBeNull();

    // Malformed value without dot must fail
    cookieJar.set("metaverse_session", "not-a-valid-cookie");
    expect(await mod.getSession()).toBeNull();

    // Delete removes session
    await mod.createSession(sampleUser);
    await mod.deleteSession();
    expect(await mod.getSession()).toBeNull();
  });

  it("throws when SESSION_SECRET is missing or shorter than 32 chars", async () => {
    const mod = await import("../apps/metaverse/lib/session");
    process.env.SESSION_SECRET = "too-short";
    await expect(
      mod.createSession({
        id: "g",
        name: "n",
        loginId: "l",
        classId: "c",
      }),
    ).rejects.toThrow("SESSION_SECRET");
  });
});
