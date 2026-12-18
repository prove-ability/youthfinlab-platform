import { GET as blog } from "../app/api/blog/route";
import { GET as naver } from "../app/api/naver-blog/route";

async function route(request, env) {
  const { pathname } = new URL(request.url);
  if (pathname === "/api/education-inquiry")
    return Response.json({ success: false, preview: true }, { status: 503 });
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405 });
  if (pathname === "/api/blog") return blog();
  if (pathname === "/api/naver-blog") return naver();
  return env.ASSETS.fetch(request);
}
const worker = {
  async fetch(request, env) {
    const res = await route(request, env);
    const out = new Response(res.body, res);
    out.headers.set("Referrer-Policy", "no-referrer");
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    return out;
  },
};

export default worker;
