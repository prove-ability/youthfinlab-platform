/**
 * @file 주식 게임 로그인·초기 설정용 공통 입력.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: stock-sim (@repo/ui 경유). admin은 로컬 Input을 사용하며 finance-sim·homepage 미사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import * as React from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

/** @remarks 사용 앱: stock-sim. 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={`flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-gray-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className || ""}`}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
