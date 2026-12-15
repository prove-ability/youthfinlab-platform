import { courses, consultation } from "./courses.js";

const page = /*html*/'';
const programs = [...courses, consultation];
const budgets = ["미정", "50만원 미만", "50만원 이상 ~ 300만원 미만", "300만원 이상"];
const maxBytes = 8192;
const endpoint = "https://www.youthfinlab.com/api/education-inquiry";
const policy = [
  "default-src 'none'",
  "style-src 'sha256-STYLE_HASH'",
  "script-src 'sha256-SCRIPT_HASH'",
  "img-src data:",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join("; ");

function result(status) {
  return Response.json({ success: status === 200 }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function readInput(request) {
  if (Number(request.headers.get("content-length")) > maxBytes) return result(413);
  const reader = request.body?.getReader();
  if (!reader) return result(400);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let raw = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return result(413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    return result(400);
  }
}

function formatInquiry(data) {
  const program = programs.find(item => item.id === data?.program);
  if (!program || data.agreement !== "on" || !budgets.includes(data.budget)) return null;
  const payload = { budget: data.budget, target: program.target, agreement: true };
  const limits = { name: 40, organization: 80, details: 1000, phoneNumber: 16 };
  for (const [key, max] of Object.entries(limits)) {
    const value = data[key];
    if (typeof value !== "string" || !value.trim() || value.length > max) return null;
    if (key !== "details" && /[\r\n]/.test(value)) return null;
    payload[key] = value.trim().replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }
  const phone = payload.phoneNumber.replace(/[ -]/g, "");
  if (!/^010\d{7,8}$/.test(phone)) return null;
  payload.phoneNumber = phone.replace(/^(010)(\d{3,4})(\d{4})$/, "$1-$2-$3");
  payload.details = `[PROVE · 스테이지] ${program.title}\n${payload.details}`;
  return payload.details.length <= 2000 ? payload : null;
}

export async function handle(request, send = fetch) {
  const url = new URL(request.url);
  if (url.pathname === "/" && ["GET", "HEAD"].includes(request.method)) {
    return new Response(request.method === "HEAD" ? null : page, { headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": policy,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    } });
  }
  if (url.pathname !== "/api/inquiry") return result(404);
  if (request.method !== "POST") return result(405);
  if (request.headers.get("origin") !== url.origin) return result(403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return result(415);
  }

  const input = await readInput(request);
  if (input instanceof Response) return input;
  const payload = formatInquiry(input);
  if (!payload) return result(400);

  try {
    const response = await send(endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return result(response.ok && (await response.json()).success === true ? 200 : 502);
  } catch {
    return result(502);
  }
}

export default { fetch: request => handle(request) };
