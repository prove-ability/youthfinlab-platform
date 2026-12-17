import type { Inquiry } from "../domain/inquiry";
import type { Deliver } from "./inquiry";

const endpoint = "https://www.youthfinlab.com/api/education-inquiry";
const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

function payloadFor(
  {
    program,
    details,
    organization,
    name,
    phoneNumber,
    budget,
    agreement,
  }: Inquiry,
  live: boolean,
) {
  return {
    target: `🔵 PROVE AI 강의 | ${program.target}`,
    budget,
    agreement,
    organization: escape(organization),
    name: escape(name),
    phoneNumber,
    details: `[PROVE AI 강의 문의${live ? "" : " · 스테이지"}] ${"group" in program ? program.group : "맞춤 상담"}\n${program.title}\n${escape(details)}`,
  };
}

export function educationDelivery(send: typeof fetch, live = false): Deliver {
  return async (inquiry) => {
    const payload = payloadFor(inquiry, live);
    if (payload.details.length > 2000) return "invalid";
    const response = await send(endpoint, {
      method: "POST",
      redirect: "error",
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
