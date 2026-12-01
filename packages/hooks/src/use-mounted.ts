/**
 * @file 마운트 완료 여부를 반환하는 훅.
 * @remarks 사용처 확인: 2026-11-29. 현재 네 앱의 import 사용처 없음. @repo/hooks에서 export되지만 UI 패키지에서도 호출하지 않음.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { useState, useEffect } from "react";

export const useMounted = () => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted;
};
