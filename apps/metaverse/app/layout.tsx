import type { Metadata, Viewport } from "next";
import { COMPANY } from "@repo/brand";
import "./globals.css";

const APP_NAME = "핀플레이";
const APP_DESCRIPTION =
  "학교 수업부터 기업 연수·워크숍까지 — 3D 캐릭터와 함께 OX·단답 금융 퀴즈, 자산 운용, 합리적 의사결정을 체험하는 youthfinlab 인터랙티브 금융 플레이그라운드";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1A1D23",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_METAVERSE_APP_URL || "http://localhost:3400",
  ),
  title: {
    default: `${APP_NAME} | ${COMPANY.wordmark} 인터랙티브 금융 플레이그라운드`,
    template: `%s | ${COMPANY.wordmark}`,
  },
  description: APP_DESCRIPTION,
  keywords: [
    "금융 교육",
    "핀플레이",
    "금융 플레이그라운드",
    "기업 금융 연수",
    "자산 관리 시뮬레이션",
    "금융 퀴즈",
    COMPANY.wordmark,
    COMPANY.name,
  ],
  authors: [{ name: COMPANY.wordmark }],
  creator: COMPANY.wordmark,
  publisher: COMPANY.wordmark,
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: `${COMPANY.wordmark} ${APP_NAME}`,
    title: `${APP_NAME} | ${COMPANY.wordmark} 인터랙티브 금융 플레이그라운드`,
    description: APP_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_NAME,
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="preconnect"
          href="https://cdn.jsdelivr.net"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-dvh antialiased selection:bg-[#1C8254]/20 selection:text-[#0D3525]">
        {children}
      </body>
    </html>
  );
}
