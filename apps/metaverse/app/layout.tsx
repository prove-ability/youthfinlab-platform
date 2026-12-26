import type { Metadata, Viewport } from "next";
import { COMPANY } from "@repo/brand";
import "./globals.css";

const APP_NAME = "유스핀 타운";
const APP_DESCRIPTION =
  "초·중·고 학생이 2D 메타버스 타운에서 OX·단답 금융 퀴즈, 은행 저축·이자, 합리적 소비와 마이룸 꾸미기를 체험하는 유스핀랩 용돈 교육 웹앱";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#19391F",
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_METAVERSE_APP_URL || "http://localhost:3400",
  ),
  title: {
    default: `${APP_NAME} | ${COMPANY.name} 용돈 교육 메타버스`,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  keywords: [
    "용돈 교육",
    "금융 교육",
    "메타버스",
    "초등 금융",
    "중등 금융",
    "고등 금융",
    "저축",
    "용돈기입장",
    COMPANY.name,
  ],
  authors: [{ name: COMPANY.name }],
  creator: COMPANY.name,
  publisher: COMPANY.name,
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: `${COMPANY.name} ${APP_NAME}`,
    title: `${APP_NAME} | ${COMPANY.name} 용돈 교육 메타버스`,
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
      <body className="min-h-dvh antialiased selection:bg-emerald-200 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
