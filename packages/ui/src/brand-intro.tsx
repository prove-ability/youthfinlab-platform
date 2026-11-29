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
