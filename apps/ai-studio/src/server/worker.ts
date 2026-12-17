declare const PROMPTS: Record<string,{html:string;raw:string;css:string;js:string}>;
import { searchFile, structuredData } from "./seo";
import { inquiryPath } from "../api/contract";
import { educationDelivery, type InquiryStore } from "./education";
import { handleInquiry } from "./inquiry";
declare const PAGES: Record<
  string,
  { title: string; description: string; body: string }
>;
declare const SHARE64: string;
declare const PDF64: string;
declare const PAGE_HTML: string;
declare const STYLE_HASH: string;
declare const SCRIPT_HASH: string;
const policy = [
  "default-src 'none'",
  `style-src 'sha256-${STYLE_HASH}'`,
  `script-src 'sha256-${SCRIPT_HASH}'`,
  "img-src data: 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join("; ");

export async function handle(request: Request, send = fetch, store?: InquiryStore) {
  const url = new URL(request.url);
  const path = url.pathname;
  const live = url.hostname === "proveailab.dev";
  const read = ["GET", "HEAD"].includes(request.method);
  const head = request.method === "HEAD";
  if (read && path.startsWith("/prompts/")) {
    const key = path.replace(/(\.txt|\/)$/, "");
    if (Object.hasOwn(PROMPTS,key)) {
      if (path.endsWith("/")) return Response.redirect(new URL(key,url),301);
      const item=PROMPTS[key], download=path.endsWith(".txt");
      const headers=new Headers({
        "Content-Type":download?"text/plain; charset=utf-8":"text/html; charset=utf-8",
        "X-Robots-Tag":"noindex, nofollow",
        "Content-Security-Policy":policy.replace(STYLE_HASH,item.css).replace(SCRIPT_HASH,item.js),
        "X-Content-Type-Options":"nosniff",
        "Cache-Control":"no-transform, max-age=60"
      });
      if(download)headers.set("Content-Disposition",'attachment; filename="'+path.split("/").pop()+'"');
      return new Response(head?null:download?item.raw:item.html,{headers});
    }
  }
  if (read && (path === "/sitemap.xml" || path === "/robots.txt"))
    return searchFile(path, Object.keys(PAGES), live, head);
  if (read && path === "/prove-share.png")
    return new Response(head ? null : Uint8Array.from(atob(SHARE64), c => c.charCodeAt(0)), {
      headers: {"Content-Type":"image/png","Cache-Control":"public, max-age=3600","X-Robots-Tag":"noindex"}
    });
  if (read && path === "/PROVE-AI.pdf") {
    return new Response(
      head ? null : Uint8Array.from(atob(PDF64), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="PROVE-AI.pdf"',
          "X-Robots-Tag": "noindex, nofollow",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "public, max-age=300, must-revalidate",
        },
      },
    );
  }
  if (read && Object.hasOwn(PAGES, path)) {
    const page = PAGES[path];
    const shell =
      path === "/"
        ? PAGE_HTML
        : PAGE_HTML.replace(
            /href="#(top|courses|instructor|faq|process)"/g,
            'href="/#$1"',
          );
    const html = shell
      .replace(
        '<div class="wide notice">__STAGE_NOTICE__</div>',
        live
          ? ""
          : '<div class="wide notice">스테이지 미리보기 · 이 양식으로 보내면 실제 문의가 접수됩니다.</div>',
      )
      .replace(
        '<meta name="robots" content="noindex,nofollow">',
        live ? "" : '<meta name="robots" content="noindex,nofollow">',
      )
      .replaceAll("__URL__", () => "https://proveailab.dev" + path)
      .replaceAll("__TITLE__", () => page.title + " | PROVE 프로브")
      .replaceAll("__DESCRIPTION__", () => page.description)
      .replace("</head>", () => live ? `${path === "/" ? '<meta name="naver-site-verification" content="0fa78488af88b6fc5828b622669a5f23bc77c5b2" />' : ""}<script type="application/ld+json">${structuredData(path, page)}</script></head>` : "</head>")
      .replace("__CONTENT__", () => page.body);
    return new Response(head ? null : html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        // Keep the public mailto link intact under the hash-only CSP.
        "Cache-Control": "no-transform",
        "X-Robots-Tag": live ? "index, follow" : "noindex, nofollow",
        "Content-Security-Policy": policy,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
      },
    });
  }
  if (url.pathname === inquiryPath)
    return handleInquiry(request, educationDelivery(send, live, store));
  return Response.json(
    { success: false },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
export default { fetch: (request: Request, env?: { INQUIRIES?: InquiryStore }) => handle(request, fetch, env?.INQUIRIES) };
