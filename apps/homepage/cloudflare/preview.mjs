import { GET as blog } from "../app/api/blog/route";
import { GET as naver } from "../app/api/naver-blog/route";

async function route(request, env) {
  const { pathname } = new URL(request.url);
  if (pathname === "/api/education-inquiry")
    return Response.json({ success: false, preview: true }, { status: 503 });
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405 });
  if (pathname === "/robots.txt")
    return new Response("User-agent: *\nDisallow: /\n");
  if (pathname === "/api/blog") return blog();
  if (pathname === "/api/naver-blog") return naver();
  // Next 16 prefetch URLs encode nested route segments with dots.
  const nested = pathname.match(
    /^(.*\/__next\.[a-z-]+)\.([a-zA-Z0-9_$%.-]+)\.txt$/
  );
  if (nested) {
    const url = new URL(request.url);
    url.pathname = nested[1] + "/" + nested[2].replaceAll(".", "/");
    url.pathname += ".txt";
    return env.ASSETS.fetch(new Request(url, request));
  }
  return env.ASSETS.fetch(request);
}
const worker = {
  async fetch(request, env) {
    const res = await route(request, env);
    const out = new Response(res.body, res);
    out.headers.set("Referrer-Policy", "no-referrer");
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    if (new URL(request.url).pathname === "/rss.xml")
      out.headers.set("Content-Type", "application/rss+xml; charset=utf-8");
    return out;
  },
};

export default worker;
