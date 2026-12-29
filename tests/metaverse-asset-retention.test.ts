import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { retainAssets } from "../apps/metaverse/scripts/retain-assets.mjs";

const origin = "https://metaverse.youthfinlab.com";
const current = "a".repeat(40);
const previous = "b".repeat(40);
const shared = "2fle_f9vp4-20.js";
const oldScript = "1k2-7ys147d5r.js";
const oldStyle = "3j8um3tflm-8y.css";
const currentStyle = "2438_p5s1sfr0.css";
const scripts = {
  [shared]: 'console.log("핀플레이");',
  [oldScript]: 'console.log("저축 목표 달성");',
  [oldStyle]: '.quiz::before { content: "금융 퀴즈"; }',
  [currentStyle]: '.quiz { color: green; }',
};
const fingerprint = (source: string) =>
  [Buffer.byteLength(source), createHash("sha256").update(source).digest("hex")] as const;

function fixture() {
  const files: Record<string, readonly [number, string]> = {
    [shared]: fingerprint(scripts[shared]),
    [oldScript]: fingerprint(scripts[oldScript]),
    [oldStyle]: fingerprint(scripts[oldStyle]),
  };
  const manifest = { release: previous, files };
  const paths: string[] = [];
  const request = async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    expect(url.origin).toBe(origin);
    paths.push(url.pathname);
    const ok = (text: string, type: string) =>
      new Response(text, { status: 200, headers: { "Content-Type": type } });
    if (url.pathname === "/yfl-release.txt") return ok(previous + "\n", "text/plain");
    if (url.pathname === `/_next/static/finplay-${previous}.json`) {
      return ok(JSON.stringify(manifest), "application/json");
    }
    if (url.pathname === "/_next/static/chunks/" + oldScript) return ok(scripts[oldScript], "text/javascript");
    if (url.pathname === "/_next/static/chunks/" + oldStyle) return ok(scripts[oldStyle], "text/css");
    throw new Error("Unexpected asset request: " + url.pathname);
  };
  return { manifest, request, paths };
}

describe("Finplay release asset retention", () => {
  let root: string;
  let chunks: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "finplay-static-"));
    chunks = join(root, "chunks");
    await mkdir(chunks);
    for (const name of [shared, currentStyle] as const) await writeFile(join(chunks, name), scripts[name]);
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("retains only missing chunks and publishes current UTF-8 byte counts without carrying older generations", async () => {
    const { request, paths } = fixture();
    await retainAssets(root, current, request);
    expect(paths.filter((path) => path.includes("/chunks/")).sort()).toEqual(
      [oldScript, oldStyle].map((name) => "/_next/static/chunks/" + name).sort(),
    );
    expect((await readdir(chunks)).sort()).toEqual(Object.keys(scripts).sort());
    for (const [name, contents] of Object.entries(scripts)) {
      expect(await readFile(join(chunks, name), "utf8")).toBe(contents);
    }
    expect(JSON.parse(await readFile(join(root, `finplay-${current}.json`), "utf8"))).toEqual({
      release: current,
      files: { [shared]: fingerprint(scripts[shared]), [currentStyle]: fingerprint(scripts[currentStyle]) },
    });
  });

  it("refuses to overwrite a current file on a name collision", async () => {
    const { manifest, request } = fixture();
    manifest.files[shared] = fingerprint("different");
    await expect(retainAssets(root, current, request)).rejects.toThrow(/collision/i);
    expect(await readFile(join(chunks, shared), "utf8")).toBe(scripts[shared]);
  });

  it("rejects a digest mismatch before writing downloaded code", async () => {
    const { manifest, request } = fixture();
    // Isolate the failed download so there is no concurrent write during cleanup.
    delete manifest.files[oldStyle];
    manifest.files[currentStyle] = fingerprint(scripts[currentStyle]);
    manifest.files[oldScript] = [Buffer.byteLength(scripts[oldScript]), "0".repeat(64)];
    await expect(retainAssets(root, current, request)).rejects.toThrow(/mismatch/i);
    expect(await readdir(chunks)).not.toContain(oldScript);
  });

  it("rejects a manifest for another release before fetching its assets", async () => {
    const { manifest, request, paths } = fixture();
    manifest.release = "c".repeat(40);
    await expect(retainAssets(root, current, request)).rejects.toThrow(/release/i);
    expect(paths.some((path) => path.includes("/chunks/"))).toBe(false);
  });

  it.each(["../bad.js", "nested/page.js", "%2Fbad.js", "https://other.invalid/a.js"])(
    "rejects non-basename entries such as %s before downloading chunks",
    async (name) => {
      const { manifest, request, paths } = fixture();
      manifest.files[name] = fingerprint("unexpected");
      await expect(retainAssets(root, current, request)).rejects.toThrow(/invalid asset/i);
      expect(paths.some((path) => path.includes("/chunks/"))).toBe(false);
    },
  );
});
