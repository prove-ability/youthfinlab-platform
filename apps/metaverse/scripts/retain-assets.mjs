// Only publish the current generation in the index. Shipping one earlier set of
// content-hashed files keeps open tabs usable without accumulating every build.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const origin = "https://metaverse.youthfinlab.com";
const chunk = /^[\w~-]{8,96}\.(?:js|css)$/;
const revision = /^[0-9a-f]{40}$/;
const digest = (data) => createHash("sha256").update(data).digest("hex");
const indexName = (id) => "finplay-" + id + ".json";

async function readLive(request, path, limit, type) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await request(origin + path, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (response.status !== 200 || !type.test(response.headers.get("content-type") ?? "")) {
        await response.body?.cancel();
        throw new Error("Unexpected live asset response for " + path + " (" + response.status + ")");
      }
      const parts = [];
      let bytes = 0;
      for await (const part of response.body) {
        bytes += part.byteLength;
        if (bytes > limit) throw new Error("Asset too large: " + path);
        parts.push(part);
      }
      return Buffer.concat(parts);
    } catch (error) {
      if (attempt >= 2) throw error;
      await delay(300 * (attempt + 1));
    }
  }
}

function validate(index, release) {
  if (!revision.test(release) || index.release !== release) throw new Error("Unexpected release");
  const files = Object.entries(index.files);
  if (files.length > 256 || ![".js", ".css"].every((ext) => files.some(([name]) => name.endsWith(ext)))) {
    throw new Error("Invalid asset set");
  }
  let total = 0;
  for (const [name, info] of files) {
    if (
      !chunk.test(name) ||
      !Array.isArray(info) ||
      info.length !== 2 ||
      !Number.isSafeInteger(info[0]) ||
      info[0] < 1 ||
      info[0] > 8_000_000 ||
      typeof info[1] !== "string" ||
      !/^[0-9a-f]{64}$/.test(info[1])
    )
      throw new Error("Invalid asset entry");
    total += info[0];
  }
  if (total > 32_000_000) throw new Error("Asset budget exceeded");
  return files;
}

export async function retainAssets(staticDir, release, request = fetch) {
  const dir = join(staticDir, "chunks");
  const files = {};
  for (const name of (await readdir(dir)).filter((name) => chunk.test(name)).sort()) {
    const bytes = await readFile(join(dir, name));
    files[name] = [bytes.length, digest(bytes)];
  }
  const current = { release, files };
  validate(current, release);

  const live = (await readLive(request, "/yfl-release.txt", 128, /.*/)).toString().trim();
  if (!revision.test(live)) throw new Error("Invalid live release");
  // The release immediately before this migration did not yet publish an index.
  const seed = JSON.parse(await readFile(new URL("./initial-assets.json", import.meta.url), "utf8"));
  const previous =
    live === seed.release
      ? seed
      : JSON.parse(
          (await readLive(request, "/_next/static/" + indexName(live), 65536, /^application\/json\b/i)).toString(),
        );
  const missing = validate(previous, live).filter(([name, [, hash]]) => {
    if (!Object.hasOwn(files, name)) return true;
    if (files[name][1] !== hash) throw new Error("Chunk name collision: " + name);
    return false;
  });
  for (let i = 0; i < missing.length; i += 4) {
    await Promise.all(
      missing.slice(i, i + 4).map(async ([name, [size, hash]]) => {
        const type = name.endsWith(".css") ? /^text\/css\b/i : /^(?:application|text)\/javascript\b/i;
        const bytes = await readLive(request, "/_next/static/chunks/" + name, size, type);
        if (bytes.length !== size || digest(bytes) !== hash) throw new Error("Asset mismatch: " + name);
        await writeFile(join(dir, name), bytes, { flag: "wx" });
      }),
    );
  }
  await writeFile(join(staticDir, indexName(release)), JSON.stringify(current));
  console.log(
    "Finplay client files:",
    Object.keys(files).length,
    "current,",
    missing.length,
    "retained from",
    live,
  );
}

if (
  process.env.YFL_PRODUCTION_WORKER === "yfl-metaverse-production" &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const release = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  await retainAssets(resolve(".next/static"), release);
}
