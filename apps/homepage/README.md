# 유스핀랩 홈페이지

[www.youthfinlab.com](https://www.youthfinlab.com/)의 소스입니다. 이전 독립 저장소에서 이 모노레포의 `apps/homepage`로 이관했으며 Cloudflare Workers에서 운영합니다. 앱 간 구성과 배포 흐름은 [루트 README](../../README.md)를 참고합니다.

## 구성

- Next.js 16, React 19, TypeScript, Tailwind CSS 4
- React Hook Form·Zod를 사용하는 교육 문의 폼
- Notion API 문의 저장, Slack Webhook 문의 알림
- next-themes 기반 라이트·다크 모드
- 네이버 블로그 원문 보관과 기존 상세 URL·사이트맵·404 유지
- `@repo/brand`의 회사 정보·토큰·캐릭터 자산 사용; 플랫폼 DB·인증 의존성 없음

기존 심볼과 편집형 레이아웃을 사용합니다. 첫 화면의 움직이는 그라데이션을 유지하고 펠트 새싹은 1:1 교육문의에만 배치합니다. 게임과 인스타그램의 캐릭터 사용 범위를 함께 변경하지 않습니다.

## 개발·검증

모노레포 루트에서 pnpm 9.15.9로 실행합니다. 이 앱에 별도로 Bun 설치를 수행하지 않습니다.

```sh
pnpm install --frozen-lockfile
pnpm --filter youthfinlab-homepage dev      # http://localhost:3300
pnpm --filter youthfinlab-homepage check    # ESLint, 타입, 회귀 검사
pnpm --filter youthfinlab-homepage build
```

`apps/homepage/.env.local`의 주요 설정:

```dotenv
NOTION_API_KEY=
NOTION_DATABASE_ID=
SLACK_WEBHOOK_URL=
# 선택적 채팅 기능
NEXT_PUBLIC_CHANNEL_PLUGIN_KEY=
```

실제 비밀값은 커밋하지 않습니다. 로컬·프리뷰 테스트에서 운영 Notion 데이터나 Slack 알림을 만들지 않습니다. 실제 문의 전달 검증은 승인된 테스트 내용으로 별도 진행합니다.

## 콘텐츠·디자인 변경 시

- 기존 교육 문구·수치·후기·폼 동작과 블로그 URL은 요청 범위에 따라 유지합니다.
- 기존 자료의 출처와 정확성은 디자인 검증과 별개입니다. `app/constants/reviews.ts`의 예시 후기 표시는 실제 출처 확인이 필요한 상태입니다.
- 모바일·데스크톱, 라이트·다크, 메뉴와 외부 링크를 브라우저에서 확인합니다.
- 원문 보관 자동화는 루트 `.github/workflows/homepage-blog-archive.yml`에서 실행합니다. HOMEPAGE_ARCHIVE_ENABLED=true이면 매시 17분(실행 지연 가능)에 네이버 RSS를 확인합니다. 기존 글을 보존하고 새 글의 본문, 테스트, 빌드, 렌더링을 검증한 뒤 데이터 두 파일만 main에 자동 반영합니다. Cloudflare Workers Builds가 main 변경을 감지해 홈페이지를 배포합니다. 수동 실행은 main에서만 가능합니다. 수동 동기화 명령은 `pnpm --filter youthfinlab-homepage sync:blog`입니다.
- 새 글 자동 발행 외의 변경은 변경 커밋 검증과 승인 후 `main` 병합·운영 배포를 진행합니다. 도메인은 `www.youthfinlab.com`과 기존 apex 리다이렉트를 유지합니다.

## 작업 기록

- [전문적인 홈페이지 디자인](docs/professional-refresh.md)
- [브랜드 개편 이력](docs/brand-refresh.md)
- [이전 호스팅 설정 이력](docs/selective-deployments.md)
- [모노레포 이전 기록](../../docs/homepage-migration/README.md)

과거 기록은 당시 검증 결과이며 현재 상태는 루트 README와 최신 코드·배포 결과를 함께 확인합니다.
