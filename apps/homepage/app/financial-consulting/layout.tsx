import type { Metadata } from "next";
import { BRAND, brandOpenGraph } from "@/lib/brand";
const description =
  "유스핀랩 재무상담 플랫폼에서 재무상태를 진단하고, 기관 신청을 통한 전문 상담사의 일대일 맞춤 상담 과정을 알아보세요.";
export const metadata: Metadata = {
  description,
  title: "기관 맞춤 1:1 재무상담 프로그램 | 유스핀랩",
  alternates: { canonical: BRAND.url + "/financial-consulting" },
  openGraph: {
    ...brandOpenGraph,
    description,
    title: "기관 맞춤 1:1 재무상담 프로그램 | 유스핀랩",
    url: BRAND.url + "/financial-consulting",
    images: [BRAND.image],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
