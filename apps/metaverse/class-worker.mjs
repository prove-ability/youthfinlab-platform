import app from "./.open-next/worker.js";
import { isReleaseAsset, serveReleaseAsset } from "./worker/release-assets.mjs";
export * from "./.open-next/worker.js";
export { FinplayRoom } from "./worker/room.mjs";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/classroom/identity") return new Response(null, { status: 404 });
    if (isReleaseAsset(request, url.pathname)) return serveReleaseAsset(request, url, env.ASSETS);
    const renew = url.pathname === "/api/classroom/renew";
    if (!renew && url.pathname !== "/api/classroom/socket") return app.fetch(request, env, ctx);
    const connection = request.headers.get("X-Finplay-Connection");
    if (renew) {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(connection ?? ""))
        return new Response(null, { status: 400 });
    } else if (request.method !== "GET" || request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response(null, { status: 426 });
    }
    if (!request.headers.get("Cookie") || request.headers.get("Origin") !== url.origin)
      return new Response(null, { status: 403 });

    const identity = await app.fetch(new Request(new URL("/api/classroom/identity", url), {
      headers: { Cookie: request.headers.get("Cookie") },
    }), env, ctx);
    // The client retries transient failures but treats a 403 as lost membership.
    if (identity.status >= 500) return new Response(null, { status: 503 });
    if (identity.status !== 200 || !identity.headers.get("Content-Type")?.includes("application/json"))
      return new Response(null, { status: 403 });
    const { classId, ...actor } = await identity.json();
    if (!classId || !actor.profileId) return new Response(null, { status: 403 });
    const room = env.FINPLAY_ROOMS.get(env.FINPLAY_ROOMS.idFromName(classId));
    const headers = { "X-Actor": encodeURIComponent(JSON.stringify(actor)) };
    if (renew) return room.fetch("https://room/renew", {
      method: "POST", headers: { ...headers, "X-Finplay-Connection": connection },
    });
    return room.fetch("https://room/socket", { headers: { ...headers, Upgrade: "websocket" } });
  },
};
