/**
 * @file Tailwind 충돌을 정리하는 클래스명 병합.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: admin의 UI. 간접 사용: admin·stock-sim의 공통 Button. finance-sim은 재무 계산만 사용하며 homepage는 로컬 구현 사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
