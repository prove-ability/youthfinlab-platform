# YouthFinLab · 유스핀랩

금융교육 홈페이지, 수업 관리자, 학생용 주식 투자 게임·재무 시뮬레이션을 함께 관리하는 모노레포입니다. 코드는 한 저장소에서 관리하고, 네 앱은 각각 Cloudflare Workers로 배포합니다.

기존 `prove-ability/youthfinlab-homepage`의 홈페이지는 `apps/homepage`로 이전했습니다. 홈페이지 수정과 블로그 보관 자동화는 이 저장소에서 진행하며 기존 도메인과 블로그 URL을 유지합니다.

## 운영 서비스

| 앱 | 운영 주소 | 역할 | 로컬 포트 |
| --- | --- | --- | --- |
| `homepage` | [www.youthfinlab.com](https://www.youthfinlab.com/) | 교육 소개·블로그 본문·교육 문의 | 3300 |
| `admin` | [invest-game-admin.youthfinlab.com](https://invest-game-admin.youthfinlab.com/) | 고객사·매니저·클래스·학생·게임 관리, 결과 분석 | 3100 |
| `stock-sim` | [invest-game.youthfinlab.com](https://invest-game.youthfinlab.com/) | 가상 주식 거래·뉴스·결과 회고 | 3000 |
| `finance-sim` | [finance-sim.youthfinlab.com](https://finance-sim.youthfinlab.com/) | 재무 진단·저축/투자·연금·투자 성향 교육 | 3200 |
| `metaverse` | 프리뷰/운영 Workers 도메인 | 초·중·고 용돈 교육 2D 메타버스 (OX·단답 퀴즈, 은행, 상점, 마이룸) | 3400 |

## 주요 기능

- **수업 운영:** 관리자가 수업과 학생을 만들고, 학생은 수업 계정 또는 발급된 QR로 접속합니다. 관리자는 진행 상황과 개별 결과를 확인합니다.
- **주식 투자 게임:** 기존 기본 모드가 기본값입니다. 관리자가 선택하면 10일 금융 위기 이벤트를 운영할 수 있습니다. 쉬움·보통·어려움, 시장 속보, 선택 이유 기록과 사후 해설을 제공합니다. 난이도별 가격 경로는 수업용으로 고정되어 있으며 실시간 시세나 학생별 무작위 가격이 아닙니다.
- **재무 시뮬레이션:** 재무 상태를 살피고 저축·투자 계획, 연금 준비, 투자 성향을 학습합니다.
- **홈페이지:** 기존 심볼과 전문적인 편집형 레이아웃을 사용합니다. 첫 화면의 움직이는 그라데이션은 유지하고, 펠트 새싹은 1:1 교육문의에만 노출합니다. 이 디자인 범위는 홈페이지이며 게임·인스타그램에 일괄 적용하지 않습니다.
- **교육 콘텐츠·문의:** 네이버 블로그 글을 보관하여 홈페이지 상세 URL에서 보여줍니다. 교육 문의는 서버 검증 후 Notion 저장과 Slack 알림을 연동합니다.

## 구조와 기술

```text
apps/
  homepage/             공식 홈페이지
  admin/                수업 관리자
  stock-sim/            주식 투자 게임
  finance-sim/          재무 시뮬레이션
packages/
  brand/                @repo/brand — 회사 정보·브랜드 토큰·캐릭터 원본
  db/                   @repo/db — Drizzle ORM·Neon PostgreSQL
  ui/                   @repo/ui — 공통 UI와 스타일
  hooks/                @repo/hooks — 공통 React hooks
  utils/                @repo/utils — 공통 유틸리티
  eslint-config/        공유 ESLint 설정
  typescript-config/    공유 TypeScript 설정
tests/                  회귀·브라우저 테스트
docs/                   설계·이전·검증 기록
```

- Next.js 16(App Router), React 19, TypeScript, Tailwind CSS 4
- pnpm workspaces, Turborepo
- 플랫폼 DB: Neon PostgreSQL + Drizzle ORM
- 관리자 인증: Stack Auth / 학생 인증: 수업 계정·QR 기반 세션
- 공통 UI: Radix UI·shadcn/ui 및 기존 CSS (관리자 MUI·CssBaseline 제거 완료)

홈페이지는 `@repo/brand`를 사용하지만 플랫폼 DB·인증에는 의존하지 않습니다. 공통 패키지를 사용할 때는 해당 앱의 `package.json`에 `workspace:*` 의존성을 선언하고, 공개 API의 JSDoc에 사용 앱을 기록합니다. 홈페이지용·플랫폼용 브랜드 CSS를 한 앱에 함께 적용하지 않습니다.

## 로컬 실행

Node.js 20 이상과 저장소의 `packageManager`에 지정된 **pnpm 9.15.9**를 사용합니다. 설치는 저장소 루트에서 실행합니다.

```sh
pnpm install --frozen-lockfile

# 필요한 앱만 실행
pnpm --filter youthfinlab-homepage dev
pnpm --filter admin dev
pnpm --filter stock-sim dev
pnpm --filter finance-sim dev

# 네 앱 동시 실행
pnpm dev
```

홈페이지의 패키지 이름은 디렉터리 이름과 다른 `youthfinlab-homepage`입니다.

### 환경 변수

필요한 앱 디렉터리에 `.env.local`을 작성합니다. 아래 표는 주요 설정이며 실제 값은 환경별로 관리합니다. 예제 환경 파일이 모든 앱에 제공되는 것은 아닙니다.

| 앱 | 주요 변수 |
| --- | --- |
| `admin` | `DATABASE_URL`, `NEXT_PUBLIC_STACK_PROJECT_ID`, `NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY`, `STACK_SECRET_SERVER_KEY` |
| 관리자 AI 데이터 생성 | `OPENAI_API_KEY`, 선택적으로 `OPENAI_GAME_MODEL` |
| 관리자 학생 앱 연결 | `NEXT_PUBLIC_WEB_APP_URL`, `NEXT_PUBLIC_FINANCE_SIM_APP_URL`, `NEXT_PUBLIC_METAVERSE_APP_URL` |
| `stock-sim`, `finance-sim`, `metaverse` | `DATABASE_URL`, `SESSION_SECRET` |
| 홈페이지 교육 문의 | `NOTION_API_KEY`, `NOTION_DATABASE_ID`, `SLACK_WEBHOOK_URL` |
| 홈페이지 선택적 채팅 | `NEXT_PUBLIC_CHANNEL_PLUGIN_KEY` |

개발·프리뷰는 테스트 DB와 해당 환경의 인증 리다이렉트를 사용합니다. 운영 비밀값을 커밋하지 않으며 검증 목적으로 운영 거래·학생 데이터·실제 교육 문의를 생성하지 않습니다.

## 검증

```sh
# 네 앱 타입 검사와 빌드 (각 앱의 빌드 환경 필요)
pnpm check-types
pnpm build

# 서버·계산·공통 모듈 회귀
pnpm test

# 홈페이지: ESLint → 타입 → 브랜드·URL·콘텐츠 회귀
pnpm --filter youthfinlab-homepage check
pnpm --filter youthfinlab-homepage build

# 해당 영역을 변경했을 때 실행
pnpm test:browser
pnpm test:loading
pnpm test:events
pnpm test:hydration
```

브라우저 테스트 준비와 격리 방식은 [테스트 안내](tests/README.md)를 참고합니다. 관리자 빌드에는 유효한 Stack Auth 환경 설정이 필요합니다. 홈페이지 외 앱의 기존 `lint` 스크립트는 `next lint`를 사용하므로 Next.js 16에서 통과하는 검사로 간주하지 않습니다. 타입 검사·회귀 테스트·빌드와 필요한 브라우저 검증을 구분해서 기록합니다.

DB 변경은 별도로 검토합니다. `pnpm db:generate`는 마이그레이션을 생성하며 `pnpm db:migrate`는 지정된 DB를 변경합니다. 실행 전 대상 환경을 확인하고 운영 적용은 승인 후 진행합니다. 자세한 내용은 [DB 안내](packages/db/README.md)를 참고합니다.

## PR과 배포

1. 작업 브랜치에서 수정하고 변경 범위에 맞는 검사를 수행합니다.
2. 변경한 커밋과 일치하는 로컬 또는 별도 미리보기 환경에서 화면·기능을 확인합니다. UI 변경은 모바일·데스크톱·라이트/다크 모드도 확인합니다.
3. 승인 후 `main`에 병합합니다. 별도 `stage` 브랜치를 필수 경로로 사용하지 않습니다.
4. 영향받는 프로젝트의 운영 배포 완료와 실제 운영 URL을 확인합니다. 병합 성공과 배포 성공은 별개입니다.

네 앱은 Cloudflare Workers Builds에서 `main` 브랜치에 연결됩니다. 홈페이지는 `apps/homepage/wrangler.live.json`을 사용합니다. 관리자·주식·재무 앱은 `production/deploy.sh`에서 대상 Worker와 바인딩을 검사한 뒤 배포합니다. 아래 표는 검증 범위이며 실제 빌드 여부는 각 Worker의 빌드 기록에서 확인합니다.

| 변경 범위 | 영향받는 앱 |
| --- | --- |
| 홈페이지 앱 코드만 | 홈페이지 |
| `@repo/brand` | 네 앱 |
| `@repo/db`, `@repo/ui` | 관리자·주식 게임·재무 시뮬레이션 |
| 루트 설정·의존성 변경 | 영향 분석 필요; 여러 앱 배포 가능 |

이전 호스팅 설정 이력은 [선택적 배포](apps/homepage/docs/selective-deployments.md), 브랜드 의존 관계는 [@repo/brand](packages/brand/README.md)를 참고합니다. 홈페이지 canonical은 `https://www.youthfinlab.com`이며 기존 블로그 slug와 정상 404 응답을 유지합니다.

### 블로그 보관 자동화

[GitHub Actions 워크플로](.github/workflows/homepage-blog-archive.yml)는 HOMEPAGE_ARCHIVE_ENABLED=true이면 매시 17분(실행 지연 가능)에 네이버 RSS를 확인합니다. 기존 글을 보존하고 새 글의 본문, 테스트, 빌드, 렌더링을 검증한 뒤 데이터 두 파일만 main에 자동 반영합니다. Cloudflare Workers Builds가 main 변경을 감지해 홈페이지를 배포합니다. 수동 실행은 main에서만 가능합니다.

## 상세 문서

- [홈페이지 개발·운영 안내](apps/homepage/README.md)
- [금융 위기 이벤트 모드](docs/financial-crisis-mode.md)
- [공통 브랜드 자산·토큰](packages/brand/README.md)
- [홈페이지 모노레포 이전 기록](docs/homepage-migration/README.md)
- [홈페이지 전문 디자인 개편 기록](apps/homepage/docs/professional-refresh.md)
- [로딩·실패 복구](docs/loading-recovery.md)
- [관리자 hydration 검증](docs/admin-hydration.md)

설계·검증 기록은 작업 당시 결과를 보존합니다. 이후 변경으로 상태가 달라질 수 있으므로 현재 코드·최신 PR·배포 결과와 함께 확인합니다.
