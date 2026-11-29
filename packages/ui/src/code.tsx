/**
 * @file 인라인 코드 표시 컴포넌트.
 * @remarks 사용처 확인: 2026-11-29. 현재 네 앱의 직접 사용처 없음. 공개 export는 호환성을 위해 유지.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { type JSX } from "react";

export function Code({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): JSX.Element {
  return <code className={className}>{children}</code>;
}
