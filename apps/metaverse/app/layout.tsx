import type { Metadata, Viewport } from "next";
import { COMPANY } from "@repo/brand";
import { entryBootstrap } from "@/lib/entry-bootstrap";
import { navigationRegistration } from "@/lib/navigation-registration";
import "./globals.css";

const APP_NAME = "핀플레이";
const APP_DESCRIPTION =
  "같은 돈으로 시작하면, 결과도 같을까요? 학교와 청년센터, 기업·기관에서 함께하는 핀플레이에서 소비와 저축부터 투자와 자산관리까지 내 선택이 만드는 차이를 경험하세요.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_METAVERSE_APP_URL || "http://localhost:3400",
  ),
  title: {
    default: `${APP_NAME} | ${COMPANY.wordmark} 인터랙티브 금융 시뮬레이션`,
    template: `%s | ${COMPANY.wordmark}`,
  },
  description: APP_DESCRIPTION,
  keywords: [
    "금융 교육",
    "핀플레이",
    "금융 시뮬레이션",
    "청년 금융교육",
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
    title: `${APP_NAME} | ${COMPANY.wordmark} 인터랙티브 금융 시뮬레이션`,
    description: APP_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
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
        <script dangerouslySetInnerHTML={{ __html: entryBootstrap }} />
        {process.env.NODE_ENV === "production" && (
          <script dangerouslySetInnerHTML={{ __html: navigationRegistration }} />
        )}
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
