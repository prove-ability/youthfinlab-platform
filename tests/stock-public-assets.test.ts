import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { proxy } from "../apps/stock-sim/proxy";
import manifest from "../apps/stock-sim/app/manifest";

describe("stock game public installation assets", () => {
  it.each([
    "/manifest.webmanifest",
    "/apple-touch-icon.png",
    ...manifest().icons!.map((icon) => icon.src),
  ])("serves %s without a session or login redirect", async (path) => {
    const response = await proxy(new NextRequest(`https://game.test${path}`));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    if (path !== "/manifest.webmanifest") {
      expect(existsSync(resolve("apps/stock-sim/public", path.slice(1)))).toBe(
        true,
      );
    }
  });

  it.each([
    "/",
    "/setup",
    "/game",
    "/result",
    "/manifest.webmanifest/private",
    "/icons/private",
    "/game.png",
  ])("still protects %s without a session", async (path) => {
    const response = await proxy(new NextRequest(`https://game.test${path}`));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://game.test/login");
  });
});
