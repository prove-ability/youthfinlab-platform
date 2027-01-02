import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../apps/metaverse/class-worker.mjs";

// OpenNext generates this module only in a Cloudflare build. Vite uses the raw
// import when it is missing and the resolved path if a local build exists.
const appFetch = vi.hoisted(() => vi.fn());
vi.mock("./.open-next/worker.js", () => ({ default: { fetch: appFetch } }));
vi.mock("../apps/metaverse/.open-next/worker.js", () => ({ default: { fetch: appFetch } }));

const origin = "https://metaverse.youthfinlab.com";
const chunk = "/_next/static/chunks/1k2-7ys147d5r.js";
const video = "/program/preview/bank-0.mp4";
const missing = () => new Response(null, { status: 404 });
const assetFetch = vi.fn<(request: Request) => Promise<Response>>();
const env = { ASSETS: { fetch: assetFetch } };
const handle = (path: string, init?: RequestInit) =>
  worker.fetch(new Request(origin + path, init), env, {});

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("Finplay in-place classroom renewal", () => {
  const connection = crypto.randomUUID();
  const headers = { Origin: origin, Cookie: "class=test", "X-Finplay-Connection": connection };
  const roomFetch = vi.fn();
  const rooms = { idFromName: vi.fn(), get: () => ({ fetch: roomFetch }) };
  const renew = (requestHeaders: HeadersInit, method = "POST") => worker.fetch(
    new Request(origin + "/api/classroom/renew", { method, headers: requestHeaders }),
    { ...env, FINPLAY_ROOMS: rooms }, {},
  );

  it("rejects invalid requests and former members before reaching the room", async () => {
    expect((await renew(headers, "GET")).status).toBe(405);
    expect((await renew({ ...headers, "X-Finplay-Connection": "invalid" })).status).toBe(400);
    expect((await renew({ ...headers, Origin: "https://example.org" })).status).toBe(403);
    expect((await renew({ ...headers, Cookie: "" })).status).toBe(403);
    expect(appFetch).not.toHaveBeenCalled();
    appFetch.mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect((await renew(headers)).status).toBe(403);
    expect(rooms.idFromName).not.toHaveBeenCalled();
    expect(roomFetch).not.toHaveBeenCalled();
  });

  it.each([500, 503, 504])("makes identity %i retryable without forwarding a member to the room", async (status) => {
    appFetch.mockResolvedValueOnce(new Response("upstream unavailable", { status }));
    const response = await renew(headers);
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("");
    appFetch.mockResolvedValueOnce(new Response(null, { status }));
    const socket = await handle("/api/classroom/socket", { headers: { ...headers, Upgrade: "websocket" } });
    expect(socket.status).toBe(503);
    expect(rooms.idFromName).not.toHaveBeenCalled();
    expect(roomFetch).not.toHaveBeenCalled();
  });

  it("uses the authenticated class and actor, forwarding only the connection identifier", async () => {
    const actor = { profileId: "p1", nickname: "다온" };
    appFetch.mockResolvedValueOnce(Response.json({ classId: "room1", ...actor }));
    roomFetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const response = await renew({ ...headers, "X-Actor": "ignored" });
    expect(response.status).toBe(204);
    const identity: Request = appFetch.mock.calls[0]![0];
    expect(identity.url).toBe(origin + "/api/classroom/identity");
    expect(identity.headers.get("Cookie")).toBe(headers.Cookie);
    expect(rooms.idFromName).toHaveBeenCalledWith("room1");
    const forwarded = new Request(roomFetch.mock.calls[0]![0], roomFetch.mock.calls[0]![1]);
    expect(forwarded.url).toBe("https://room/renew");
    expect(forwarded.method).toBe("POST");
    expect(forwarded.headers.get("X-Finplay-Connection")).toBe(connection);
    expect(JSON.parse(decodeURIComponent(forwarded.headers.get("X-Actor")!))).toEqual(actor);
    expect(forwarded.headers.has("Cookie")).toBe(false);
  });
});

describe("Finplay static files during a release", () => {
  it("makes only two short same-origin redirects, then returns an uncached 404", async () => {
    vi.useFakeTimers();
    const start = Date.now();
    assetFetch.mockImplementation(async () => missing());
    let path = chunk + "?dpl=release&next=https%3A%2F%2Fother.invalid";
    for (const attempt of ["1", "2"]) {
      const pending = handle(path);
      await vi.runAllTimersAsync();
      const response = await pending;
      expect(response.status).toBe(307);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      const url = new URL(response.headers.get("Location")!, origin);
      expect(url.origin).toBe(origin);
      expect(url.pathname).toBe(chunk);
      expect(url.searchParams.get("dpl")).toBe("release");
      expect(url.searchParams.getAll("__fp_retry")).toEqual([attempt]);
      path = url.pathname + url.search;
    }
    const last = await handle(path);
    expect(last.status).toBe(404);
    expect(last.headers.has("Location")).toBe(false);
    expect(last.headers.get("Cache-Control")).toBe("no-store");
    expect(Date.now() - start).toBe(900);
    expect(assetFetch).toHaveBeenCalledTimes(3);
    expect(appFetch).not.toHaveBeenCalled();
  });

  it("covers production chunk names, stylesheets, maps and OX clips", async () => {
    for (const path of [
      "/_next/static/chunks/turbopack-27u243h3tbor7.js", "/_next/static/chunks/2438_p5s1sfr0.css",
      "/program/preview/yeouido-map.webp", "/program/preview/campus.mp4", "/program/preview/avatar.mp4",
    ]) {
      assetFetch.mockResolvedValueOnce(missing());
      const result = await handle(path + "?__fp_retry=2");
      expect(result.status).toBe(404);
      expect(result.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(appFetch).not.toHaveBeenCalled();
  });

  it("keeps the version query and allows a video range to succeed after a miss", async () => {
    vi.useFakeTimers();
    const partial = new Response("abc", { status: 206, headers: { "Content-Range": "bytes 0-2/100" } });
    assetFetch.mockResolvedValueOnce(missing()).mockResolvedValueOnce(partial);
    const init = { headers: { Range: "bytes=0-2" } };
    const pending = handle(video + "?v=abc", init);
    await vi.runAllTimersAsync();
    const location = (await pending).headers.get("Location")!;
    expect(location).toBe(video + "?v=abc&__fp_retry=1");
    expect(await handle(location, init)).toBe(partial);
    expect(assetFetch.mock.calls[1]![0].headers.get("Range")).toBe("bytes=0-2");
  });

  it("passes through HEAD, cache validation and non-404 responses intact", async () => {
    for (const status of [200, 304, 416, 503]) {
      const response = new Response(null, { status });
      assetFetch.mockResolvedValueOnce(response);
      expect(await handle("/program/preview/report-2.webp", { method: "HEAD" })).toBe(response);
      expect(assetFetch.mock.calls.at(-1)![0].method).toBe("HEAD");
    }
  });

  it("rejects malformed retry counts without redirecting", async () => {
    assetFetch.mockImplementation(async () => missing());
    for (const attempt of ["", "-1", "0", "01", "1&__fp_retry=1", "Infinity", "3"]) {
      const response = await handle(video + "?__fp_retry=" + attempt, { method: "HEAD" });
      expect(response.status).toBe(404);
      expect(response.headers.has("Location")).toBe(false);
    }
  });

  it("leaves normal routes, non-assets, other methods and classroom guards alone", async () => {
    const forwarded = missing();
    appFetch.mockResolvedValue(forwarded);
    for (const path of [
      "/", "/api/health", "/town", "/program/preview/unknown.mp4", "/program/preview/report-4.mp4",
      "/program/preview/bank-1.mp4/other", "/program/preview/%2Fother.mp4", "//other.invalid/file.js",
      "/_next/static/chunks/nested/1k2-7ys147d5r.js", chunk + ".map", "/_next/image",
    ]) expect(await handle(path)).toBe(forwarded);
    expect(await handle(chunk, { method: "POST" })).toBe(forwarded);
    expect(await handle(chunk, { headers: { Upgrade: "websocket" } })).toBe(forwarded);
    expect((await handle("/api/classroom/identity")).status).toBe(404);
    expect((await handle("/api/classroom/socket")).status).toBe(426);
    expect(assetFetch).not.toHaveBeenCalled();
  });
});
