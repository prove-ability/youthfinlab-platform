import { load } from "cheerio";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { sourceFontSize } from "./blog-font-size.mjs";
import { completeImageDimensions } from "./blog-image-dimensions.mjs";
import { BlogSourceError, fetchPublicBody } from "./blog-source-fetch.mjs";

export { fetchPublicBody };

export function safeLink(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
const clean = (text) =>
  text.replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " ");
export function parsePostBody(html) {
  const $ = load(html);
  const root = $(".se-main-container").first();
  if (!root.length) throw new Error("Public article body not found");
  root.find("script,style,iframe,object,embed").remove();
  const inline = (element) => {
    const result = [];
    function walk(node, bold = false, href, fontSize) {
      if (node.type === "text") {
        const text = clean(node.data);
        if (text)
          result.push({
            text,
            ...(bold ? { bold: true } : {}),
            ...(href ? { href } : {}),
            ...(fontSize ? { fontSize } : {}),
          });
        return;
      }
      if (node.name === "br") {
        result.push({ text: "\n" });
        return;
      }
      const nextHref =
        node.name === "a" ? safeLink($(node).attr("href")) : href;
      const nextSize = sourceFontSize($, node, fontSize);
      for (const child of node.children || [])
        walk(
          child,
          bold || ["strong", "b"].includes(node.name),
          nextHref,
          nextSize
        );
    }
    walk(element);
    return result;
  };
  const paragraphs = (component) =>
    component
      .find(".se-text-paragraph")
      .toArray()
      .map(inline)
      .filter((parts) =>
        parts
          .map((p) => p.text)
          .join("")
          .trim()
      );
  // Captions and tables previously rendered plain text: add sizes without changing emphasis/links.
  const sizedPlainParagraphs = (component) =>
    paragraphs(component).map((parts) =>
      parts.map(({ text, fontSize }) => ({
        text,
        ...(fontSize ? { fontSize } : {}),
      }))
    );
  const blocks = [];
  root.children(".se-component").each((_, element) => {
    const c = $(element);
    if (c.hasClass("se-text")) {
      for (const parts of paragraphs(c))
        blocks.push({ type: "paragraph", parts });
    } else if (c.hasClass("se-quotation")) {
      blocks.push({ type: "quote", paragraphs: paragraphs(c) });
    } else if (c.hasClass("se-image") || c.hasClass("se-imageStrip")) {
      c.find("img.se-image-resource").each((_, image) => {
        const img = $(image);
        const src = safeLink(img.attr("data-lazy-src") || img.attr("src"));
        if (
          !src ||
          !(
            new URL(src).hostname.endsWith(".pstatic.net") ||
            new URL(src).hostname === "img.seoul.co.kr"
          )
        )
          throw new Error("Unexpected image source");
        const anchor = img.closest("a");
        const rawLinkData = anchor.attr("data-linkdata");
        const linkData = rawLinkData ? JSON.parse(rawLinkData) : {};
        const href =
          linkData.linkUse === "true" || linkData.linkUse === true
            ? safeLink(linkData.link)
            : safeLink(anchor.attr("href"));
        const width = Number(img.attr("data-width") || img.attr("width"));
        const height = Number(img.attr("data-height") || img.attr("height"));
        blocks.push({
          type: "image",
          src,
          ...(href ? { href } : {}),
          alt: clean(img.attr("alt") || "본문 이미지"),
          ...(width > 0 && height > 0 ? { width, height } : {}),
        });
      });
      const captionParagraphs = sizedPlainParagraphs(c);
      const caption = captionParagraphs
        .map((parts) => parts.map((p) => p.text).join(""))
        .join("\n");
      if (caption && blocks.at(-1)?.type === "image") {
        blocks.at(-1).caption = caption;
        blocks.at(-1).captionParagraphs = captionParagraphs;
      }
    } else if (c.hasClass("se-horizontalLine")) {
      blocks.push({ type: "divider" });
    } else if (c.hasClass("se-oglink")) {
      const href = c
        .find("a")
        .toArray()
        .map((a) => safeLink($(a).attr("href")))
        .find(Boolean);
      if (!href) throw new Error("Missing linked content URL");
      blocks.push({
        type: "link",
        href,
        title: clean(c.find(".se-oglink-title").text()).trim() || href,
        description: clean(c.find(".se-oglink-summary").text()).trim(),
      });
    } else if (c.hasClass("se-placesMap")) {
      const title = clean(c.find(".se-map-title").text()).trim();
      const address = clean(c.find(".se-map-address").text()).trim();
      blocks.push({ type: "place", title, address });
    } else if (c.hasClass("se-table")) {
      const rows = c
        .find("tr")
        .toArray()
        .map((row) =>
          $(row)
            .children("td,th")
            .toArray()
            .map((cell) => ({
              paragraphs: sizedPlainParagraphs($(cell)),
              text: clean(
                $(cell)
                  .find(".se-text-paragraph")
                  .toArray()
                  .map((p) => $(p).text())
                  .join("\n")
              ).trim(),
              colSpan: Number($(cell).attr("colspan")) || 1,
              rowSpan: Number($(cell).attr("rowspan")) || 1,
            }))
        );
      blocks.push({ type: "table", rows });
    } else {
      throw new Error("Unsupported article component: " + c.attr("class"));
    }
  });
  if (!blocks.some((b) => b.type === "paragraph"))
    throw new Error("Empty article body");
  return { version: 1, blocks };
}

export async function collectBodies(
  posts,
  existing,
  fetchHtml,
  { onDeferred } = {}
) {
  const next = { ...existing };
  const dimensionsCache = new Map();
  // Preserve published snapshots; source edits need a separate reviewed refresh.
  for (const post of posts) {
    if (next[post.id]) continue;
    let html;
    try {
      html = await fetchHtml(post);
    } catch (error) {
      if (
        !onDeferred ||
        !(error instanceof BlogSourceError) ||
        !error.retryable ||
        error.postId !== post.id
      ) {
        throw error;
      }
      onDeferred({ id: post.id, kind: error.kind, message: error.message });
      continue;
    }
    next[post.id] = await completeImageDimensions(
      parsePostBody(html),
      undefined,
      dimensionsCache
    );
  }
  return next;
}

async function main() {
  const posts = JSON.parse(
    await readFile(new URL("../data/blog-posts.json", import.meta.url), "utf8")
  );
  const dest = new URL("../data/blog-content.json", import.meta.url);
  const existing = JSON.parse(await readFile(dest, "utf8"));
  const cacheDir = process.env.BLOG_SOURCE_CACHE;
  const bodies = await collectBodies(
    posts,
    existing,
    cacheDir
      ? (post) =>
          readFile(
            new URL(
              post.id + ".html",
              pathToFileURL(cacheDir.replace(/\/?$/, "/"))
            ),
            "utf8"
          )
      : fetchPublicBody
  );
  await writeFile(dest, JSON.stringify(bodies, null, 2) + "\n");
  console.log("Full article snapshots: " + Object.keys(bodies).length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
