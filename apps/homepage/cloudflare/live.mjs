import { GET as blog } from "../app/api/blog/route";
import { GET as naver } from "../app/api/naver-blog/route";
import { POST as inquiry } from "../app/api/education-inquiry/route";

const worker = {
  async fetch(request, env) {
    const { pathname, hostname } = new URL(request.url);
    // Workers Assets canonicalizes .html URLs. Naver expects the original path.
    if (pathname === "/naver2f3493dfa37c34f5bc9f90bf8ee78c42.html") {
      return new Response(
        "naver-site-verification: naver2f3493dfa37c34f5bc9f90bf8ee78c42.html"
      );
    }
    if (pathname === "/api/education-inquiry") {
      if (
        !env.NOTION_API_KEY ||
        !env.NOTION_DATABASE_ID ||
        !env.SLACK_WEBHOOK_URL
      )
        return Response.json({ success: false }, { status: 503 });
      if (request.method !== "POST")
        return new Response(null, { status: 405, headers: { Allow: "POST" } });
      if (hostname !== "www.youthfinlab.com")
        return new Response(null, { status: 403 });
      return inquiry(request);
    }
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405 });
    if (pathname === "/api/blog") return blog();
    if (pathname === "/api/naver-blog") return naver();
    return env.ASSETS.fetch(request);
  },
};

export default worker;
