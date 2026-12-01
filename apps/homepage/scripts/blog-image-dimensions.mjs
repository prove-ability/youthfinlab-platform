import sharp from "sharp";

export const hasDimensions = (image) =>
  Number.isFinite(image.width) &&
  image.width > 0 &&
  Number.isFinite(image.height) &&
  image.height > 0;

/** Collection-time only; no image probing on page requests or in the browser. */
export async function measureImage(src) {
  const url = new URL(src);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !(
      url.hostname.endsWith(".pstatic.net") ||
      url.hostname === "img.seoul.co.kr"
    )
  )
    throw new Error("Unexpected image source");
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("image/")
  )
    throw new Error("Image response is not valid: " + response.status);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > 20 * 1024 * 1024)
      throw new Error("Image exceeds metadata fetch limit");
    chunks.push(chunk);
  }
  const metadata = await sharp(Buffer.concat(chunks)).metadata();
  const dimensions = metadata.autoOrient || metadata;
  const result = { width: dimensions.width, height: dimensions.height };
  if (!hasDimensions(result))
    throw new Error("Image has no measurable dimensions");
  return result;
}

export async function completeImageDimensions(
  content,
  measure = measureImage,
  cache = new Map()
) {
  const next = structuredClone(content);
  for (const block of next.blocks) {
    if (block.type !== "image" || hasDimensions(block)) continue;
    if (!cache.has(block.src)) cache.set(block.src, await measure(block.src));
    const dimensions = cache.get(block.src);
    if (!hasDimensions(dimensions)) throw new Error("Invalid image dimensions");
    Object.assign(block, {
      width: dimensions.width,
      height: dimensions.height,
    });
  }
  return next;
}
