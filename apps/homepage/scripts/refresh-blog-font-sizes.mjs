import { readFile, writeFile } from "node:fs/promises";
import { parsePostBody } from "./blog-content.mjs";
import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";
export function withoutSizes(value) {
  if (Array.isArray(value)) return value.map(withoutSizes);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(
          ([k]) =>
            k !== "fontSize" &&
            k !== "captionParagraphs" &&
            !(k === "paragraphs" && "text" in value)
        )
        .map(([k, v]) => [k, withoutSizes(v)])
    );
  return value;
}
export function addSizesOnly(previous, next) {
  if (!isDeepStrictEqual(withoutSizes(previous), withoutSizes(next)))
    throw new Error("Source content changed; font-only refresh refused");
  return next;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.argv[2])
    throw new Error("Provide the reviewed source-cache directory");
  const dest = new URL("../data/blog-content.json", import.meta.url);
  const previous = JSON.parse(await readFile(dest, "utf8"));
  const next = {};
  for (const [id, body] of Object.entries(previous)) {
    const source = await readFile(process.argv[2] + "/" + id + ".html", "utf8");
    next[id] = addSizesOnly(body, parsePostBody(source));
  }
  await writeFile(dest, JSON.stringify(next, null, 2) + "\n");
  console.log("Size-only refresh:", Object.keys(next).length);
}
