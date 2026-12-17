import type { Metadata } from "next";
import { BRAND, brandOpenGraph } from "@/lib/brand";
const description =
  "학교와 기관, 기업을 위한 맞춤 금융교육을 문의하세요. 교육 대상과 희망 일정, 수업 주제를 유스핀랩에 전달할 수 있습니다.";
export const metadata: Metadata = {
  description,
  title: "학교·기관·기업 맞춤 금융교육 문의 | 유스핀랩",
  alternates: { canonical: BRAND.url + "/education-inquiry" },
  openGraph: {
    ...brandOpenGraph,
    description,
    title: "학교·기관·기업 맞춤 금융교육 문의 | 유스핀랩",
    url: BRAND.url + "/education-inquiry",
    images: [BRAND.image],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
