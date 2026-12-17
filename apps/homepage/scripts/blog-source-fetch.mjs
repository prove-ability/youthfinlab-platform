import { setTimeout as delay } from "node:timers/promises";

const BODY_TIMEOUT_MS = 20_000;
const RETRY_DELAY_MS = 750;
const TRANSIENT_HTTP = new Set([408, 502, 504]);
const TRANSIENT_NETWORK = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
]);

function classify(error) {
  if (error?.name === "TimeoutError") return "timeout";
  if (TRANSIENT_NETWORK.has(error?.cause?.code)) return "network";
  return null;
}

export class BlogSourceError extends Error {
  constructor(message, { postId, kind, retryable }) {
    super(message);
    this.name = "BlogSourceError";
    this.postId = postId;
    this.kind = kind;
    this.retryable = retryable;
  }
}

export async function fetchPublicBody(
  post,
  { request = globalThis.fetch, wait = delay, warn = console.warn } = {}
) {
  const id = post.id;
  if (!/^\d+$/.test(id)) throw new Error("Invalid source ID");
  const url = "https://m.blog.naver.com/youthfinlab/" + id;

  for (const attempt of [1, 2]) {
    let failure;
    try {
      const response = await request(url, {
        signal: AbortSignal.timeout(BODY_TIMEOUT_MS),
        redirect: "error",
        headers: {
          "User-Agent":
            "YouthFinLab-Archive/1.0 (+https://www.youthfinlab.com/blog)",
        },
      });
      if (response.ok) return await response.text();
      if (response.body) await response.body.cancel().catch(() => {});
      failure = {
        kind: "HTTP " + response.status,
        retryable: TRANSIENT_HTTP.has(response.status),
      };
    } catch (error) {
      const kind = classify(error);
      failure = { kind: kind ?? "request error", retryable: kind !== null };
    }
    const info = `Naver article ${id}: ${failure.kind} (attempt ${attempt}/2)`;
    if (!failure.retryable || attempt === 2) {
      if (failure.retryable) {
        throw new BlogSourceError(info, {
          postId: id,
          kind: failure.kind,
          retryable: true,
        });
      }
      throw new Error(info);
    }
    warn(info + "; retrying once");
    await wait(RETRY_DELAY_MS);
  }
}
