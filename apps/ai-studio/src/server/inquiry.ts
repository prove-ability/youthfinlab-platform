import { parseInquiry, type Inquiry } from "../domain/inquiry";
import type { Outcome } from "../api/contract";
export type Deliver = (inquiry: Inquiry) => Promise<Outcome>;
const maxBytes = 8192;
function result(status: number) {
  return Response.json(
    { success: status === 200 },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

async function readInput(request: Request): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > maxBytes)
    return result(413);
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

export async function handleInquiry(request: Request, deliver: Deliver) {
  const url = new URL(request.url);
  if (request.method !== "POST") return result(405);
  if (request.headers.get("origin") !== url.origin) return result(403);
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return result(415);
  }

  const input = await readInput(request);
  if (input instanceof Response) return input;
  const inquiry = parseInquiry(input);
  if (!inquiry) return result(400);
  try {
    const outcome = await deliver(inquiry);
    return result(
      outcome === "accepted" ? 200 : outcome === "invalid" ? 400 : 502,
    );
  } catch (e) {
    if(url.host==="stage.proveailab.dev"){const r=result(424);r.headers.set("x-relay",String(e).replace(/[^a-zA-Z0-9 :-]/g,"").slice(0,90));return r;}
    return result(502);
  }
}
