# @repo/brand

유스핀랩의 공개 회사 정보·브랜드 토큰·승인된 펠트 새싹 원본을 관리합니다. DB, 인증, React, 환경변수 의존성은 없습니다.

| 경로 | 사용 앱 | 책임 |
| --- | --- | --- |
| @repo/brand | homepage, admin, stock-sim, finance-sim | COMPANY 공개 정보. 플랫폼은 BrandIntro에서도 사용 |
| @repo/brand/homepage.css | homepage | 기존 base layer의 HSL 브랜드 토큰 |
| @repo/brand/platform.css | admin, stock-sim, finance-sim (@repo/ui/brand.css 경유) | 기존 비계층 :root 토큰 |
| @repo/brand/assets/sprout-felt.webp | homepage 직접, 플랫폼 세 앱의 ui CSS 경유 | 승인된 이미지 바이트를 그대로 재사용 |

홈페이지/게임의 현재 팔레트와 CSS 우선순위는 다릅니다. 두 토큰 파일을 한 앱에 동시에 적용하거나 하나의 색으로 합치지 마세요. 컴포넌트 레이아웃·다크 모드·거래 의미 색상·SEO 설명·인증은 각 앱에 남깁니다. 홈페이지의 워드마크 폰트와 favicon/OG 파생물도 기존 디자인을 유지합니다.

새싹 원본은 이 패키지에서 수정합니다. 홈페이지 public/brand/sprout-felt-v1.webp는 이미 배포된 URL 호환을 위한 기존 파일이며 현재 컴포넌트는 패키지 자산을 import합니다. public/brand/sprout-a.webp와 기존 favicon/OG 주소는 이력/호환성을 위해 유지합니다. 캐릭터 변경 시 파생물·기존 URL 처리와 회귀 테스트를 함께 검토하세요.

사용처 변경 시 src/index.ts JSDoc과 이 표를 갱신하세요. 실제로 소비하는 앱/패키지의 package.json에 workspace 의존성을 선언해야 워크스페이스에서 변경 영향을 추적할 수 있습니다.

## 검증

- 루트: pnpm test (브랜드 정보·이미지 해시·추출 전 토큰·의존성 경계 회귀 포함)
- 홈페이지: pnpm --filter youthfinlab-homepage check:brand / lint / typecheck / build
- 나머지 앱: pnpm --filter admin build / --filter stock-sim build / --filter finance-sim build
- 영향 분석: turbo run build --filter=...@repo/brand --dry=json → 네 앱
- 영향 분석: turbo run build --filter=...@repo/db --dry=json → 관리자·두 게임, 홈페이지 제외
- 영향 분석: turbo run build --filter=youthfinlab-homepage --dry=json → 홈페이지

관리자 빌드는 기존 Stack Auth 환경이 필요합니다. 더미 인증키나 운영 DB를 로컬 테스트에 넣지 않습니다. 배포 단위는 앱별 Cloudflare Worker이며 운영 병합·배포는 별도 승인 대상입니다.
