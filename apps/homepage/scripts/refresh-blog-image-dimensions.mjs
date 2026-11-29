import { readFile, writeFile } from "node:fs/promises";
import { completeImageDimensions } from "./blog-image-dimensions.mjs";
const file = new URL("../data/blog-content.json", import.meta.url);
const content = JSON.parse(await readFile(file, "utf8"));
const next = {};
const cache = new Map();
for (const [id, body] of Object.entries(content)) {
  next[id] = await completeImageDimensions(body, undefined, cache);
}
await writeFile(file, JSON.stringify(next, null, 2) + "\n");
console.log("Completed image metadata:", cache.size, "unique images");
