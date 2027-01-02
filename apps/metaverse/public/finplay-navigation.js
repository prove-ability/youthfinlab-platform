// Forward the original navigation, including cookies, the QR query and redirects.
// Never replay a server action or respond to app data, media or socket requests.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate" || request.destination !== "document") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !["/", "/town", "/qr-login"].includes(url.pathname)) return;
  event.respondWith(navigate(request));
});

function retryable(response) {
  return [502, 503, 504].includes(response.status) &&
    !response.headers.has("cf-mitigated") && !response.headers.has("retry-after");
}

async function navigate(request) {
  const first = await fetch(request);
  if (!retryable(first) || request.signal.aborted) return first;
  // Spread retries when a classroom refreshes together.
  await new Promise((resolve) => setTimeout(resolve, 250 + Math.random() * 500));
  if (request.signal.aborted) return first;
  const response = await fetch(request).catch(() => first);
  if (response !== first) first.body?.cancel().catch(() => {});
  // Leave unknown-length streams and any upstream error page intact.
  if (!retryable(response) || (response.body && response.headers.get("content-length") !== "0")) return response;

  // An empty href resolves to the current URL, including its query, without
  // putting any class codes or QR tokens in the markup.
  return new Response(`<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>핀플레이 연결 오류</title>
<style>
body{margin:0;color:#0d3525;background:white;font:1rem/1.6 system-ui,sans-serif;word-break:keep-all}
main{max-width:26rem;margin:12vh auto;padding:1.5rem}
h1{font-size:1.5rem}
a{display:inline-block;background:#166442;color:white;padding:.8rem 1.5rem;border-radius:.7rem;font-weight:600}
a:focus-visible{outline:3px solid #0d3525;outline-offset:4px}
</style></head>
<body><main><h1>핀플레이에 연결하지 못했어요</h1>
<p>잠시 후 다시 시도해 주세요. 계속 연결되지 않으면 인터넷 연결을 확인해 주세요.</p>
<a href="">다시 시도하기</a></main></body></html>`, {
    status: response.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'",
    },
  });
}
