import type { Metadata } from "next";
import { BRAND, brandOpenGraph } from "@/lib/brand";
const description =
  "유스핀랩이 학교, 청년센터, 기업에서 진행한 금융교육과 재무상담 사례를 읽고 대상별 수업 주제와 운영 방법을 살펴보세요.";
export const metadata: Metadata = {
  description,
  title: "금융교육 블로그 | 청소년·청년·기업 교육 사례 | 유스핀랩",
  alternates: {
    canonical: BRAND.url + "/blog",
    types: { "application/rss+xml": BRAND.url + "/rss.xml" },
  },
  openGraph: {
    ...brandOpenGraph,
    description,
    title: "금융교육 블로그 | 청소년·청년·기업 교육 사례 | 유스핀랩",
    url: BRAND.url + "/blog",
    images: [BRAND.image],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
