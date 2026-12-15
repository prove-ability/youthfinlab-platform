import { inquiryPath } from "../api/contract";
import { educationDelivery } from "./education";
import { handleInquiry } from "./inquiry";
declare const PAGE_HTML: string;
declare const STYLE_HASH: string;
declare const SCRIPT_HASH: string;
const policy = [
  "default-src 'none'",
  `style-src 'sha256-${STYLE_HASH}'`,
  `script-src 'sha256-${SCRIPT_HASH}'`,
  "img-src data:",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join("; ");

export async function handle(request: Request, send = fetch) {
  const url = new URL(request.url);
  if (url.pathname === "/" && ["GET", "HEAD"].includes(request.method)) {
    return new Response(request.method === "HEAD" ? null : PAGE_HTML, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy": policy,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
      },
    });
  }
  if (url.pathname === inquiryPath)
    return handleInquiry(request, educationDelivery(send));
  return Response.json(
    { success: false },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
export default { fetch: (request: Request) => handle(request) };
