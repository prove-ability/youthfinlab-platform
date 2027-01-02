import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { navigationRegistration } from "../apps/metaverse/lib/navigation-registration";

const origin = "https://metaverse.youthfinlab.com";
const worker = readFileSync(new URL("../apps/metaverse/public/finplay-navigation.js", import.meta.url), "utf8");

function dispatch(path: string, overrides = {}, beforeRetry?: () => void) {
  const fetch = vi.fn<(request: Request) => Promise<Response>>();
  const respondWith = vi.fn<(response: Promise<Response>) => void>();
  const addEventListener = vi.fn();
  const setTimeout = vi.fn((resolve: () => void, _delay: number) => { beforeRetry?.(); resolve(); });
  runInNewContext(worker, { self: { location: { origin }, addEventListener }, URL, Response, fetch, setTimeout });
  expect(addEventListener.mock.calls.map(([event]) => event)).toEqual(["fetch"]);
  const request = {
    method: "GET", mode: "navigate", destination: "document", signal: new AbortController().signal,
    url: new URL(path, origin).href, ...overrides,
  };
  function run() {
    addEventListener.mock.calls[0][1]({ request, respondWith });
    return respondWith.mock.calls[0]?.[0];
  }
  return { request, run, fetch, setTimeout };
}

describe("Finplay navigation worker", () => {
  it("registers after load only on the secure production origin and tolerates unavailable workers", async () => {
    const register = vi.fn().mockRejectedValue(new Error("blocked"));
    const addEventListener = vi.fn();
    function visit(site: string, navigator: object = { serviceWorker: { register } }) {
      runInNewContext(navigationRegistration, { location: { origin: site }, navigator, addEventListener });
    }
    visit("http://metaverse.youthfinlab.com");
    visit("https://yfl-metaverse-trial.workers.dev");
    visit(origin, {});
    expect(addEventListener).not.toHaveBeenCalled();
    visit(origin);
    expect(register).not.toHaveBeenCalled();
    expect(addEventListener).toHaveBeenCalledWith("load", expect.any(Function), { once: true });
    await addEventListener.mock.calls[0][1]();
    expect(register).toHaveBeenCalledWith("/finplay-navigation.js", { updateViaCache: "none" });
  });

  it("leaves server actions, RSC, assets, APIs, frames and other origins to the browser", () => {
    for (const [path, changes] of [
      ["/town", { method: "POST" }], ["/town?_rsc=1", { mode: "cors" }], ["/", { destination: "iframe" }],
      ["/_next/static/app.js", {}], ["/api/health", {}], ["/api/classroom/socket", {}],
      ["/town/subpage", {}], ["https://example.org/town", {}],
    ] as const) {
      const { run, fetch } = dispatch(path, changes);
      expect(run()).toBeUndefined();
      expect(fetch).not.toHaveBeenCalled();
    }
  });

  it.each([["/?code=123", 502], ["/town", 503], ["/qr-login?token=a%26b&classId=1", 504]] as const)(
    "retries the original %s navigation once with jitter on %i", async (path, status) => {
      const { run, request, fetch, setTimeout } = dispatch(path);
      const next = new Response("ok");
      fetch.mockResolvedValueOnce(new Response(null, { status })).mockResolvedValueOnce(next);
      expect(await run()).toBe(next);
      expect(fetch.mock.calls).toEqual([[request], [request]]);
      expect(setTimeout).toHaveBeenCalledTimes(1);
      const delay = setTimeout.mock.calls[0][1];
      expect(delay).toBeGreaterThanOrEqual(250);
      expect(delay).toBeLessThan(750);
    },
  );

  it("passes through redirects, challenges and server backoff without a retry", async () => {
    for (const response of [
      Response.redirect(origin + "/town"), new Response("ok"),
      new Response(null, { status: 503, headers: { "cf-mitigated": "challenge" } }),
      new Response(null, { status: 503, headers: { "Retry-After": "1" } }),
      ...[401, 403, 404, 429, 500].map((status) => new Response(null, { status })),
    ]) {
      const { run, fetch } = dispatch("/");
      fetch.mockResolvedValueOnce(response);
      expect(await run()).toBe(response);
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  });

  it("does not retry a cancelled navigation", async () => {
    const controller = new AbortController();
    const { run, fetch } = dispatch("/town", { signal: controller.signal }, () => controller.abort());
    const first = new Response(null, { status: 503 });
    fetch.mockResolvedValueOnce(first);
    expect(await run()).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("only replaces empty retry failures, preserving status and query without reflecting the QR token", async () => {
    for (const empty of [
      new Response(null, { status: 502 }),
      new Response("", { status: 504, headers: { "Content-Length": "0" } }),
    ]) {
      const { run, request, fetch } = dispatch("/qr-login?classId=abc&token=private%3Cscript%3E");
      fetch.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(empty);
      const response = await run();
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(response.status).toBe(empty.status);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("content-type")).toContain("text/html");
      const html = await response.text();
      expect(html).not.toContain("private");
      expect(html).toContain('<html lang="ko">');
      expect(html).toContain('<a href="">다시 시도하기</a>');
      expect(new URL("", request.url).href).toBe(request.url);
    }
  });

  it("keeps streamed error pages and second-attempt challenges untouched", async () => {
    for (const second of [
      new Response("maintenance", { status: 503 }),
      new Response(null, { status: 503, headers: { "cf-mitigated": "challenge" } }),
      new Response(null, { status: 503, headers: { "Retry-After": "3" } }),
    ]) {
      const { run, fetch } = dispatch("/town");
      fetch.mockResolvedValueOnce(new Response(null, { status: 502 })).mockResolvedValueOnce(second);
      expect(await run()).toBe(second);
      expect(second.bodyUsed).toBe(false);
      expect(fetch).toHaveBeenCalledTimes(2);
    }
  });

  it("preserves the original error page if the retry loses its connection", async () => {
    const { run, fetch } = dispatch("/town");
    const first = new Response("maintenance", { status: 503 });
    fetch.mockResolvedValueOnce(first).mockRejectedValueOnce(new TypeError("offline"));
    expect(await run()).toBe(first);
    expect(first.bodyUsed).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
