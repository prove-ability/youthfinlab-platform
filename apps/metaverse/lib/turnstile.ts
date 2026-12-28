import "server-only";

export const METAVERSE_JOIN_TURNSTILE_ACTION = "metaverse_join";

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export interface TurnstileVerifyParams {
  token: string | undefined;
  expectedAction: string;
  remoteIp?: string | null;
  fetchImpl?: typeof fetch;
}

export type TurnstileVerifyResult =
  | { ok: true; skipped?: boolean }
  | { ok: false; error: string };

interface SiteverifyApiResponse {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

function getAllowedHostnames(): Set<string> {
  const raw = process.env.TURNSTILE_HOSTNAMES ?? "";
  return new Set(
    raw
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Cloudflare Turnstile 서버 사이드 Siteverify 검증 (Fail-Closed).
 * - `TURNSTILE_SECRET`이 설정되어 있으면 토큰·action·hostname을 엄격하게 검증합니다.
 * - 프로덕션 호스트 허용 목록(`TURNSTILE_HOSTNAMES`)에는 `localhost`/`127.0.0.1`을 넣지 않습니다.
 * - 로컬 개발/테스트 환경에서 `TURNSTILE_SECRET`과 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`가 모두 미설정인 경우에만 통과합니다.
 */
export async function verifyTurnstileToken(
  params: TurnstileVerifyParams,
): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET?.trim();
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

  if (!secret) {
    if (siteKey || process.env.NODE_ENV === "production") {
      return {
        ok: false,
        error: "보안 확인 설정이 올바르지 않습니다. 관리자에게 문의해 주세요.",
      };
    }
    return { ok: true, skipped: true };
  }

  const allowedHostnames = getAllowedHostnames();
  if (allowedHostnames.size === 0) {
    return {
      ok: false,
      error: "보안 확인 도메인 설정을 확인해 주세요.",
    };
  }

  const { token, expectedAction, remoteIp, fetchImpl = fetch } = params;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return {
      ok: false,
      error: "보안 확인(Turnstile)을 완료한 뒤 다시 입장해 주세요.",
    };
  }

  const form = new URLSearchParams({
    secret,
    response: token,
  });
  if (remoteIp && remoteIp.trim().length > 0) {
    form.set("remoteip", remoteIp.trim());
  }

  let data: SiteverifyApiResponse | null;
  try {
    const res = await fetchImpl(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: form,
    });
    if (!res.ok) {
      return {
        ok: false,
        error: "보안 확인 서버 응답이 원활하지 않습니다. 다시 시도해 주세요.",
      };
    }
    data = (await res.json()) as SiteverifyApiResponse | null;
  } catch {
    return {
      ok: false,
      error: "보안 확인 중 네트워크 오류가 발생했습니다. 다시 시도해 주세요.",
    };
  }

  const returnedHostname =
    typeof data?.hostname === "string" ? data.hostname.toLowerCase() : "";

  if (
    data?.success !== true ||
    data.action !== expectedAction ||
    !allowedHostnames.has(returnedHostname)
  ) {
    return {
      ok: false,
      error: "보안 확인이 만료되었거나 유효하지 않습니다. 다시 시도해 주세요.",
    };
  }

  return { ok: true };
}
