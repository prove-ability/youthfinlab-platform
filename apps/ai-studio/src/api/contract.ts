import type { Inquiry } from "../domain/inquiry";
export const inquiryPath = "/api/inquiry";
export type Outcome = "accepted" | "invalid" | "unknown";

export type InquiryRequest = Record<keyof Inquiry, string>;
