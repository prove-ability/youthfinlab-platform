/**
 * 공개 브랜드 정보. 런타임·서버·환경변수 의존성이 없는 모듈.
 * @remarks 사용 앱: homepage·admin·stock-sim·finance-sim 직접, 플랫폼 세 앱은 @repo/ui/BrandIntro에서도 사용.
 */
export const COMPANY = {
  name: "유스핀랩",
  englishName: "YouthFinLab",
  wordmark: "youthfinlab",
  url: "https://www.youthfinlab.com",
  email: "contact@youthfinlab.com",
  instagram: "https://www.instagram.com/youthfinlab/",
  instagramHandle: "@youthfinlab",
  naverBlog: "https://blog.naver.com/youthfinlab",
  registrationNumber: "281-22-02031",
  representative: "고진주",
  address: "서울특별시 강남구 테헤란로 70길 12, 402",
  womenEnterpriseCertificate: "제0118-2024-33844호",
} as const;
