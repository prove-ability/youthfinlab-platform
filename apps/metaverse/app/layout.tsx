import type { Metadata, Viewport } from "next";
import { COMPANY } from "@repo/brand";
import "./globals.css";

const APP_NAME = "유스핀 타운";
const APP_DESCRIPTION =
  "학교 수업부터 기업 연수·워크숍까지 — 2D 메타버스에서 OX·단답 금융 퀴즈, 자산 운용, 합리적 의사결정을 게이미피케이션으로 체험하는 youthfinlab 플랫폼";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#101318",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_METAVERSE_APP_URL || "http://localhost:3400",
  ),
  title: {
    default: `${APP_NAME} | ${COMPANY.wordmark} 게이미피케이션 금융 메타버스`,
    template: `%s | ${COMPANY.wordmark}`,
  },
  description: APP_DESCRIPTION,
  keywords: [
    "금융 교육",
    "게이미피케이션",
    "기업 금융 연수",
    "금융 메타버스",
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
    title: `${APP_NAME} | ${COMPANY.wordmark} 게이미피케이션 금융 메타버스`,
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
      <body className="min-h-dvh antialiased selection:bg-[#3182F6]/20 selection:text-[#191F28]">
        {children}
      </body>
    </html>
  );
}
