export const LECTURE_LOCATION = [
  "초록우산",
  "세이브더칠드런",
  "함께하는 사랑밭",
  "서울시 중구청",
  "하나은행",
  "하나증권",
  "KSD나눔재단",
  "방배유스센터",
  "용인청년LAB",
  "한국자활복지개발원",
  "부산광역자활센터",
] as const;

export const PARTNER_LOGOS: Record<(typeof LECTURE_LOCATION)[number], string> =
  {
    초록우산: "/partners/childfund.png",
    세이브더칠드런: "/partners/save-children.svg",
    "함께하는 사랑밭": "/partners/withgo.svg",
    "서울시 중구청": "/partners/junggu.png",
    하나은행: "/partners/hana-bank.png",
    하나증권: "/partners/hana-securities.svg",
    KSD나눔재단: "/partners/ksd-foundation.jpg",
    방배유스센터: "/partners/bangbae.svg",
    용인청년LAB: "/partners/yongin.jpg",
    한국자활복지개발원: "/partners/kdissw.svg",
    부산광역자활센터: "/partners/busan.svg",
  };
