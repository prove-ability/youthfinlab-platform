import type { Metadata, Viewport } from "next";
import { COMPANY } from "@repo/brand";
import QueryProvider from "@/contexts/QueryProvider";
import { ToastProvider } from "@/contexts/ToastContext";
import "./globals.css";
import "@repo/ui/brand.css";

const APP_NAME = "재무 시뮬레이션";
const APP_DESCRIPTION =
  "나의 수입·지출·자산을 입력하고 저축 vs 투자, 연금 준비, 투자 성향까지 한 번에 체험하는 청년 재무 시뮬레이션 프로그램";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
  viewportFit: "cover",
  themeColor: "#19391F",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_FINANCE_SIM_APP_URL || "http://localhost:3200"
  ),

  title: {
    default: `${COMPANY.name} | ${APP_NAME}`,
    template: `%s | ${COMPANY.name} ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  keywords: [
    "재무 시뮬레이션",
    "청년 재무",
    "투자 성향 분석",
    "연금 시뮬레이션",
    "저축 vs 투자",
    "재무 교육",
    COMPANY.name,
  ],
  authors: [{ name: COMPANY.name }],
  creator: COMPANY.name,
  publisher: COMPANY.name,

  // 검색 엔진 - 수업용 내부 서비스이므로 인덱싱 비허용
  robots: {
    index: false,
    follow: false,
  },

  // Open Graph
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: `${COMPANY.name} ${APP_NAME}`,
    title: `${COMPANY.name} | ${APP_NAME}`,
    description: APP_DESCRIPTION,
  },

  // Apple Web App (홈 화면 추가)
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_NAME,
  },

  // 기타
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
    <html lang="ko" suppressHydrationWarning>
      <body className="yfl-game bg-yfl-canvas">
        <QueryProvider>
          <ToastProvider>
            <div className="mx-auto max-w-xl min-h-dvh bg-white shadow-sm">
              {children}
            </div>
          </ToastProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
