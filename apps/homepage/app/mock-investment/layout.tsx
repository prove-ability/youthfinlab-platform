import type { Metadata } from "next";
import { BRAND, brandOpenGraph } from "@/lib/brand";
const description =
  "가상 자금으로 투자 결정을 연습하는 유스핀랩 모의투자체험을 소개합니다. 학교와 기업에서 활용할 수 있는 체험 방식과 교육 내용을 확인하세요.";
export const metadata: Metadata = {
  description,
  title: "학교·기업 모의투자 교육과 모의투자체험 | 유스핀랩",
  alternates: { canonical: BRAND.url + "/mock-investment" },
  openGraph: {
    ...brandOpenGraph,
    description,
    title: "학교·기업 모의투자 교육과 모의투자체험 | 유스핀랩",
    url: BRAND.url + "/mock-investment",
    images: [BRAND.image],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
