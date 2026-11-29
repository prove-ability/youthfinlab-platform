import { COMPANY } from "@repo/brand";

/** 홈페이지 SEO 어댑터. 회사 정보는 @repo/brand, 페이지별 메타데이터는 이 앱에서 관리. */
export const BRAND = {
  name: COMPANY.name,
  url: COMPANY.url,
  naverBlog: COMPANY.naverBlog,
  instagram: COMPANY.instagram,
  title: "유스핀랩 | 금융교육 전문기업",
  description:
    "금융교육 전문기업 유스핀랩은 청소년, 청년, 일반인을 위한 맞춤형 금융교육 프로그램을 제공합니다. 체계적인 커리큘럼과 전문 강사진이 함께합니다.",
  image: "/brand/social-card.png",
} as const;

export const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": BRAND.url + "/#organization",
  name: BRAND.name,
  alternateName: COMPANY.englishName,
  url: BRAND.url,
  logo: BRAND.url + "/android-chrome-512x512.png",
  description: BRAND.description,
  email: COMPANY.email,
  sameAs: [BRAND.instagram, BRAND.naverBlog],
};

export const brandOpenGraph = {
  title: BRAND.title,
  description: BRAND.description,
  siteName: BRAND.name,
  locale: "ko_KR",
  type: "website" as const,
  images: [{ url: BRAND.image, width: 1200, height: 630, alt: BRAND.title }],
};
