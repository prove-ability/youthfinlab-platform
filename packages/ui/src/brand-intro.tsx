/**
 * @file 새싹과 제목을 배치하는 공통 브랜드 소개.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: admin 대시보드, stock-sim·finance-sim 로그인. homepage 미사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
import { COMPANY } from "@repo/brand";
interface BrandIntroProps {
  title: string;
  description: string;
}

/** @remarks 사용 앱: admin 대시보드, stock-sim·finance-sim 로그인. 브랜드 원본은 @repo/brand. */
export function BrandIntro({ title, description }: BrandIntroProps) {
  return (
    <div className="yfl-intro">
      <div>
        <p className="yfl-brand-label">{COMPANY.name} · 금융교육</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <span className="yfl-sprout" aria-hidden="true" />
    </div>
  );
}
