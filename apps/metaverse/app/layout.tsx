import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "유스핀 타운 | 유스핀랩 용돈 교육 메타버스",
  description:
    "초·중·고 학생이 2D 메타버스 타운에서 OX·단답 금융 퀴즈, 은행 저축·이자, 합리적 소비와 마이룸 꾸미기를 체험하는 유스핀랩 용돈 교육 웹앱",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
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
