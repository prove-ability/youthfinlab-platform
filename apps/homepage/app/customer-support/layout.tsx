import type { Metadata } from "next";
import { BRAND, brandOpenGraph } from "@/lib/brand";
const description =
  "유스핀랩 금융교육의 사전 진단부터 교육 설계, 진행, 결과 보고까지의 절차와 자주 묻는 질문, 상담 연락처를 확인하세요.";
export const metadata: Metadata = {
  description,
  title: "고객지원 | 유스핀랩",
  alternates: { canonical: BRAND.url + "/customer-support" },
  openGraph: {
    ...brandOpenGraph,
    description,
    title: "고객지원 | 유스핀랩",
    url: BRAND.url + "/customer-support",
    images: [BRAND.image],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
