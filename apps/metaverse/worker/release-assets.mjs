const nextChunk = /^\/_next\/static\/chunks\/[\w~-]{8,96}\.(?:js|css)$/;
const nextFont = /^\/_next\/static\/media\/[\w~-]{8,96}(?:\.[\w-]+)?\.woff2$/;
const preview = /^\/program\/preview\/(?:(?:avatar|campus|yeouido|(?:bank|report)-[0-3])\.(?:webp|mp4)|(?:campus|yeouido)-map\.webp)$/;
const retryParam = "__fp_retry";

export function isReleaseAsset(request, pathname) {
  return (request.method === "GET" || request.method === "HEAD") &&
    !request.headers.has("Upgrade") &&
    (nextChunk.test(pathname) || nextFont.test(pathname) || preview.test(pathname));
}

// Asset-first routing normally serves hits without running this Worker. A binding
// fetch is pinned to this deployment. A browser redirect can reach the new one.
export async function serveReleaseAsset(request, url, assets) {
  const response = await assets.fetch(request);
  if (response.status !== 404) return response;
  void response.body?.cancel().catch(() => {});

  const attempts = url.searchParams.getAll(retryParam);
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (attempts.length > 1 || (attempts.length === 1 && attempts[0] !== "1")) {
    return new Response(null, { status: 404, headers });
  }

  // Two short delays at most. Keep the method, Range header and release query.
  await new Promise((resolve) => setTimeout(resolve, attempts.length === 0 ? 200 : 700));
  url.searchParams.set(retryParam, String(attempts.length + 1));
  headers.set("Location", url.pathname + url.search);
  return new Response(null, { status: 307, headers });
}
