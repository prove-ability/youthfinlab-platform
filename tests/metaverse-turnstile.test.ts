import { afterEach, describe, expect, it, vi } from "vitest";
import {
  METAVERSE_JOIN_TURNSTILE_ACTION,
  verifyTurnstileToken,
} from "../apps/metaverse/lib/turnstile";

const ORIGINAL_ENV = {
  TURNSTILE_SECRET: process.env.TURNSTILE_SECRET,
  TURNSTILE_HOSTNAMES: process.env.TURNSTILE_HOSTNAMES,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
};

afterEach(() => {
  vi.unstubAllEnvs();
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Cloudflare Turnstile server-side siteverify", () => {
  it("skips when neither secret nor sitekey is configured (local dev/tests)", async () => {
    delete process.env.TURNSTILE_SECRET;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

    const res = await verifyTurnstileToken({
      token: undefined,
      expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
    });
    expect(res).toEqual({ ok: true, skipped: true });
  });

  it("fails closed in production even if both settings are absent", async () => {
    vi.stubEnv("NODE_ENV", "production");
    delete process.env.TURNSTILE_SECRET;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const result = await verifyTurnstileToken({
      token: undefined,
      expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
    });
    expect(result.ok).toBe(false);
  });

  it("returns a recoverable error for an empty verification response", async () => {
    process.env.TURNSTILE_SECRET = "fixture";
    process.env.TURNSTILE_HOSTNAMES = "metaverse.youthfinlab.com";
    const result = await verifyTurnstileToken({
      token: "fixture",
      expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
      fetchImpl: async () => new Response("null"),
    });
    expect(result.ok).toBe(false);
  });

  it("fails closed when sitekey is set but secret is missing", async () => {
    delete process.env.TURNSTILE_SECRET;
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAHDM9bFWmdZ5rYCQ";

    const res = await verifyTurnstileToken({
      token: "valid-token",
      expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
    });
    expect(res.ok).toBe(false);
  });

  it("accepts a valid token matching expected action and allowed hostname", async () => {
    process.env.TURNSTILE_SECRET = "secret-key";
    process.env.TURNSTILE_HOSTNAMES = "metaverse.youthfinlab.com";

    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: METAVERSE_JOIN_TURNSTILE_ACTION,
          hostname: "metaverse.youthfinlab.com",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const res = await verifyTurnstileToken({
      token: "fresh-token-123",
      expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
      remoteIp: "203.0.113.10",
      fetchImpl: mockFetch,
    });
    expect(res).toEqual({ ok: true });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("rejects wrong action, disallowed hostname, replay, empty/oversized tokens, and network errors", async () => {
    process.env.TURNSTILE_SECRET = "secret-key";
    process.env.TURNSTILE_HOSTNAMES = "metaverse.youthfinlab.com";

    // Empty & oversized tokens
    expect(
      (
        await verifyTurnstileToken({
          token: "",
          expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await verifyTurnstileToken({
          token: "a".repeat(2049),
          expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
        })
      ).ok,
    ).toBe(false);

    // Wrong action
    const wrongActionFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: "other_action",
          hostname: "metaverse.youthfinlab.com",
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;
    expect(
      (
        await verifyTurnstileToken({
          token: "tok",
          expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
          fetchImpl: wrongActionFetch,
        })
      ).ok,
    ).toBe(false);

    // Disallowed localhost hostname in production
    const localhostFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: METAVERSE_JOIN_TURNSTILE_ACTION,
          hostname: "localhost",
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;
    expect(
      (
        await verifyTurnstileToken({
          token: "tok",
          expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
          fetchImpl: localhostFetch,
        })
      ).ok,
    ).toBe(false);

    // Replayed token
    const replayFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: false,
          "error-codes": ["timeout-or-duplicate"],
        }),
        { status: 200 },
      ),
    ) as unknown as typeof fetch;
    expect(
      (
        await verifyTurnstileToken({
          token: "replayed-tok",
          expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
          fetchImpl: replayFetch,
        })
      ).ok,
    ).toBe(false);

    // Network failure (fail closed)
    const networkFail = vi.fn(async () => {
      throw new Error("ECONNRESET");
    }) as unknown as typeof fetch;
    expect(
      (
        await verifyTurnstileToken({
          token: "tok",
          expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
          fetchImpl: networkFail,
        })
      ).ok,
    ).toBe(false);
  });
});
