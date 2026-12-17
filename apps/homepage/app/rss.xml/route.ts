import { BRAND } from "@/lib/brand";
import { getBlogPosts } from "@/lib/blog-posts";
export const dynamic = "force-static";
function xml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export function GET() {
  const blog = BRAND.url + "/blog";
  const items = getBlogPosts().map((post) => {
    const url = blog + "/" + encodeURIComponent(post.slug);
    return (
      "<item><title>" +
      xml(post.title) +
      "</title><link>" +
      url +
      "</link><guid>" +
      url +
      "</guid><pubDate>" +
      new Date(post.pubDate).toUTCString() +
      "</pubDate><description>" +
      xml(post.description) +
      "</description></item>"
    );
  });
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>유스핀랩 금융교육 사례</title><link>' +
      blog +
      "</link><description>학교, 청년센터와 기업의 금융교육 및 재무상담 사례</description><language>ko-KR</language>" +
      items.join("") +
      "</channel></rss>",
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } }
  );
}
