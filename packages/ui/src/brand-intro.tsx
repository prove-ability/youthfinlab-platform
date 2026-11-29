/**
 * @file 새싹과 제목을 배치하는 공통 브랜드 소개.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: admin 대시보드, stock-sim·finance-sim 로그인. homepage 미사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
interface BrandIntroProps {
  title: string;
  description: string;
}

/** @remarks 사용 앱: admin, stock-sim, finance-sim. 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
export function BrandIntro({ title, description }: BrandIntroProps) {
  return (
    <div className="yfl-intro">
      <div>
        <p className="yfl-brand-label">유스핀랩 · 금융교육</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <span className="yfl-sprout" aria-hidden="true" />
    </div>
  );
}
