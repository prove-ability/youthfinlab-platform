import sharp from "sharp";
import { createHash } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";

export async function thumbnails(root) {
  const posts = JSON.parse(
    readFileSync(join(root, "data/blog-posts.json"), "utf8")
  );
  const folder = join(root, "public/thumbs");
  mkdirSync(folder, { recursive: true });
  const map = {};
  const queue = posts.filter((p) => p.thumbnail);
  async function next() {
    while (queue.length) {
      const { id, thumbnail } = queue.shift();
      const url = new URL(thumbnail);
      if (url.origin !== "https://blogthumb.pstatic.net") continue;
      try {
        const res = await fetch(url, {
          redirect: "error",
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok || !res.headers.get("content-type")?.startsWith("image/"))
          throw Error("source");
        const bytes = await sharp(Buffer.from(await res.arrayBuffer()), {
          limitInputPixels: 40000000,
        })
          .rotate()
          .resize(400, 400, { fit: "cover", withoutEnlargement: true })
          .webp({ quality: 76 })
          .toBuffer();
        const name =
          createHash("sha256").update(bytes).digest("hex").slice(0, 24) +
          ".webp";
        writeFileSync(join(folder, name), bytes);
        map[id] = "/thumbs/" + name;
      } catch {
        console.warn("Using original thumbnail", id);
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, next));
  console.log("Local WebP thumbnails", Object.keys(map).length);
  const page = join(root, "app/blog/page.tsx");
  const src = readFileSync(page, "utf8");
  if (!src.includes("src={post.thumbnail}"))
    throw Error("Check blog thumbnail markup");
  writeFileSync(
    page,
    "const thumbs: Record<string,string> = " +
      JSON.stringify(map) +
      ";\n" +
      src.replace(
        "src={post.thumbnail}",
        "src={thumbs[post.id] ?? post.thumbnail}"
      )
  );
}

export function staticFiles(out, production = false) {
  if (!production)
    writeFileSync(join(out, "robots.txt"), "User-agent: *\nDisallow: /\n");
  copyFileSync(
    production ? "cloudflare/live-headers" : "cloudflare/_headers",
    join(out, "_headers")
  );
  // Next 16 emits nested files but its client requests dot-separated segments.
  for (const file of readdirSync(out, { recursive: true })) {
    const path = file.replaceAll("\\", "/");
    const match = path.match(/^(.*?)(__next\.[a-z-]+)\/(.+\.txt)$/);
    if (match)
      copyFileSync(
        join(out, file),
        join(out, match[1] + match[2] + "." + match[3].replaceAll("/", "."))
      );
  }
}
