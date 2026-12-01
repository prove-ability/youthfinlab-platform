/**
 * @file 주식 게임 로그인·초기 설정용 레이블.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: stock-sim (@repo/ui 경유). admin은 로컬 Label을 사용하며 finance-sim·homepage 미사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import * as React from "react";

export interface LabelProps
  extends React.LabelHTMLAttributes<HTMLLabelElement> {}

/** @remarks 사용 앱: stock-sim. 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={`text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${className || ""}`}
        {...props}
      />
    );
  }
);
Label.displayName = "Label";

export { Label };
