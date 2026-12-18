# Cloudflare 테스트 배포

운영 사이트와 DNS는 Vercel에 유지한다. 미리보기 전용 Worker는 공개 주소이며 인증으로 보호되지 않는다. 운영 키와 실데이터를 넣지 않는다. GitHub 자동 배포는 연결하지 않았다.

## 빌드와 검증

저장소의 의존성을 설치한 뒤 apps/homepage에서 실행한다. Chrome과 Wrangler 계정 인증이 필요하다. 배포 대상 계정과 Worker 이름을 먼저 대조한다.

~~~sh
node scripts/check-hosting.mjs https://www.youthfinlab.com
node scripts/build-cloudflare-preview.mjs
pnpm dlx wrangler@4.174.0 deploy --config wrangler.preview.json --dry-run
pnpm dlx wrangler@4.174.0 deploy --config wrangler.preview.json
node scripts/check-hosting.mjs https://youthfinlab-homepage-preview.sudoku.workers.dev
node scripts/check-rendered-pages.mjs https://youthfinlab-homepage-preview.sudoku.workers.dev
~~~

Next.js 정적 내보내기는 별도 임시 디렉터리를 사용하고 dist/cloudflare/assets를 새로 만든다. 블로그 목록 썸네일은 빌드 시 400px 이내 WebP로 변환한다. 원본을 불러올 수 없으면 기존 URL을 유지한다. 본문 이미지는 원본을 사용한다. Worker에서 읽기 전용 블로그 API 두 개를 실행한다. 두 핸들러가 NextResponse.json 외 기능을 사용하면 응답 어댑터를 다시 검토한다. Next.js 버전을 바꿀 때 중첩 경로의 사전 로딩 파일 매핑을 검사한다.

## 운영 전 확인

- Windows 앱 제어 정책에서 workerd 실행이 차단돼 vinext 실행 검증은 보류했다. 이 빌드는 Next.js 정적 페이지와 Worker 조합이다.
- 문의 양식은 전송을 차단하며 API는 503을 반환한다. 운영용 Notion, Slack, 채널톡, GA4는 이 미리보기에서 검증하지 않는다.
- 미리보기 전용 검색 제외 헤더와 robots 설정을 운영으로 복사하지 않는다. canonical과 RSS, 사이트맵은 기존 운영 도메인을 유지한다.
- 블로그 수집 커밋 후 자동 배포, 장애 시 복구, 이미지 전송량, 실제 운영용 API와 테스트 전용 저장소의 연동을 확인한 다음 DNS 전환을 별도로 결정한다.

## Free 운영 원칙

/api/*에만 Worker 우선 실행을 적용한다. 페이지와 정적 파일은 Assets가 직접 응답하며 _headers에서 검색 제외와 해시 파일 캐시를 설정한다. Next.js가 미리 불러오는 경로도 빌드 때 생성한다. 유료 이미지 변환이나 KV를 사용하지 않는다. Workers 무료 한도는 계정의 다른 Worker와 공유하므로 실제 API 호출량과 CPU 사용량을 전환 전에 확인한다.

## 운영 전환 전 검증

운영 빌드에는 NEXT_PUBLIC_CHANNEL_PLUGIN_KEY가 필요하다. NEXT_PUBLIC_GA4_ID는 기존 홈페이지 기본값을 사용한다. 미리보기와 출력 디렉터리를 분리한다.

    node scripts/build-cloudflare-preview.mjs --production
    pnpm dlx wrangler@4.174.0 deploy --config wrangler.live.json --dry-run --outdir dist/live-test
    node scripts/check-cloudflare-live.mjs

마지막 검사는 Node에서 번들의 fetch를 대체해 외부 전송 없이 Notion 저장과 Slack 호출 순서를 확인한다. 실서비스에서는 Worker에 NOTION_API_KEY, NOTION_DATABASE_ID, SLACK_WEBHOOK_URL을 비밀값으로 등록해야 한다. 누락 시 문의 API는 503을 반환한다.

운영 라우팅과 자동 배포는 아직 연결하지 않았다. DNS 위임 후 메일과 수업용 호스트를 점검한다. 운영 전환 전에 www 전용 도메인과 루트 주소의 경로·쿼리를 보존하는 308 리디렉션, 네이버 자동 수집 성공 후 최신 main 재빌드를 준비한다. 문제가 생기면 기존 Vercel 프로젝트의 www와 루트 DNS 대상을 복원한다.
