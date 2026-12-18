import type { Deliver } from "./inquiry";

const endpoint = "https://www.youthfinlab.com/api/education-inquiry";
const lifetime = 30 * 24 * 60 * 60;
export interface InquiryStore {
  put(key: string, value: string, options: { expiration: number }): Promise<void>;
}

export function educationDelivery(send: typeof fetch, live: boolean, store?: InquiryStore): Deliver {
  return async ({program, ...fields}) => {
    if (!store) throw Error("Missing inquiry storage");
    const now = Math.floor(Date.now()/1000);
    const expiration = now + lifetime;
    const id = crypto.randomUUID();
    const key = new Date(now*1000).toISOString().slice(0,10) + "-" + id;
    await store.put(key, JSON.stringify({
      receivedAt: new Date(now*1000).toISOString(),
      expiresAt: new Date(expiration*1000).toISOString(),
      program: program.id, ...fields,
    }), { expiration });

    // Only fixed labels and a random reference leave the expiring store.
    const payload = {
      name: "PROVE AI · " + id.slice(0,8),
      organization: "Cloudflare KV에서 확인",
      phoneNumber: "비공개",
      budget: "비공개",
      agreement: true,
      target: `🔵 PROVE AI 강의 | ${program.target}`,
      details: [
        `[PROVE AI 강의 문의${live ? "" : " · 스테이지"}] ${"group" in program ? program.group : "맞춤 상담"}`,
        program.title,
        "Cloudflare KV → prove-ai-inquiries-" + (live ? "production" : "stage"),
        "접수번호 " + key,
        "접수 후 30일 동안 조회 가능",
      ].join("\n"),
    };
    const response = await send(endpoint, {
      method: "POST",
      // Workers supports manual mode. Reject redirects via response.ok below.
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) return "unknown";
    const json: unknown = await response.json();
    return json &&
      typeof json === "object" &&
      "success" in json &&
      json.success === true
      ? "accepted"
      : "unknown";
  };
}
