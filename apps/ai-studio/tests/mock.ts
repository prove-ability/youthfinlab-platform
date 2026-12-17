import type { InquiryRequest } from "../src/api/contract";
const calls: InquiryRequest[] = [];
Object.assign(window, { calls });
window.fetch = async (_url, options) => {
  calls.push(JSON.parse(String(options?.body)));
  if (innerWidth === 390) throw Error("simulated failure");
  if (innerWidth === 768)
    return Response.json({ success: false }, { status: 400 });
  return Response.json({ success: true });
};
