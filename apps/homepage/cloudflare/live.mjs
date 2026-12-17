import { GET as blog } from "../app/api/blog/route";
import { GET as naver } from "../app/api/naver-blog/route";
import { POST as inquiry } from "../app/api/education-inquiry/route";

const worker = {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/education-inquiry") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      if (
        !env.NOTION_API_KEY ||
        !env.NOTION_DATABASE_ID ||
        !env.SLACK_WEBHOOK_URL
      )
        return Response.json({ success: false }, { status: 503 });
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
