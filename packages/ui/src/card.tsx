/**
 * @file 초기 템플릿에서 남은 링크 카드.
 * @remarks 사용처 확인: 2026-11-29. 현재 네 앱의 직접 사용처 없음. admin의 로컬 Card와 별개. 재사용 전에 템플릿 UTM 주소와 API를 검토할 것.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { type JSX } from "react";

export function Card({
  className,
  title,
  children,
  href,
}: {
  className?: string;
  title: string;
  children: React.ReactNode;
  href: string;
}): JSX.Element {
  return (
    <a
      className={className}
      href={`${href}?utm_source=create-turbo&utm_medium=basic&utm_campaign=create-turbo"`}
      rel="noopener noreferrer"
      target="_blank"
    >
      <h2>
        {title} <span>-&gt;</span>
      </h2>
      <p>{children}</p>
    </a>
  );
}
