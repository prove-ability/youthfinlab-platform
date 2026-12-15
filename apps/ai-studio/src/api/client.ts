import { inquiryPath, type Outcome, type InquiryRequest } from "./contract";
export async function submitInquiry(
  values: InquiryRequest,
  send: typeof fetch = fetch,
): Promise<Outcome> {
  try {
    const response = await send(inquiryPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      signal: AbortSignal.timeout(22000),
    });
    if ([400, 413].includes(response.status)) return "invalid";
    if (!response.ok) return "unknown";
    const result: unknown = await response.json();
    return result &&
      typeof result === "object" &&
      "success" in result &&
      result.success === true
      ? "accepted"
      : "unknown";
  } catch {
    // Delivery may already have succeeded. Never replay automatically.
    return "unknown";
  }
}
