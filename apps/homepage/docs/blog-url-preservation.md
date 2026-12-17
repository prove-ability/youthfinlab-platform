# Blog URL preservation

## Problem and approach

GSC on 2026-11-16 listed seven old article URLs as 404. Detail pages depended on the current Naver RSS window, so an article could disappear even while its Naver original remained public. The list, detail route and sitemap now read the same versioned `data/blog-posts.json`. No runtime fetch to the production domain or Naver is required to resolve a published URL. Unknown URLs use Next.js `notFound()` (404 + noindex), not a redirect to `/404`.

Dependency graph: verified public sources → persistent archive → list/API/detail/sitemap → regression tests + build → HTTP checks → data-only main commit → Vercel.

## Initial source evidence

- Existing 50 posts copied from the production `/api/blog` response on 2026-11-16, retaining their URLs and descriptions.
- Seven GSC 404s recovered using Naver's public YouthFinLab post listing and each article's PostView page. One additional crawled-but-unindexed article was recovered at the same time.
- Original post IDs: 223899956152 (한양중), 223830766539 (여성기업인증), 223824246910 (후성그룹), 223750005616 (지역아동센터), 223723863657 (금융교육 강사), 223719782045 (화성시문화재단), 223305136934 (한울타리), 223717506868 (홍천농업고).
- Recovered descriptions are excerpts of the first eight nonempty text paragraphs of the actual public originals, HTML-escaped before storage. Titles and publication dates come from the public list. They are not AI-reconstructed full articles; the existing “네이버 블로그에서 전체 글 보기” link still opens the original. Date-only recovery records use midnight UTC without inventing a publication time.

## Updates and operating tradeoff

New posts are published only after their data is durably committed. `npm run sync:blog` fetches the public RSS and adds new source IDs without deleting missing entries or overwriting an existing slug/title/body. A source title edit cannot break its existing URL. Duplicate new titles receive a source-ID suffix. Explicit corrections and removals require a reviewed data change; private/deleted originals are not automatically mirrored as deletions.

HOMEPAGE_ARCHIVE_ENABLED=true이면 매시 17분(실행 지연 가능)에 네이버 RSS를 확인합니다. 기존 글을 보존하고 새 글의 본문, 테스트, 빌드, 렌더링을 검증한 뒤 데이터 두 파일만 main에 자동 반영합니다. Vercel이 운영 배포를 담당합니다. 수동 실행은 main에서만 가능합니다.

Actions needs contents:write on main. Concurrent main changes reject the push and the next run retries. Disable HOMEPAGE_ARCHIVE_ENABLED to pause publication.

## Validation

- Regression coverage: source identity, RSS rollover, source title edits, duplicate titles, malformed/empty feeds, all eight GSC URLs, encoded Korean lookup, sitemap parity and existing branding metadata.
- Build and HTTP/browser results are recorded in the PR. Unknown URL must return HTTP 404 with no redirect and noindex; each recovered URL must return 200 with its own canonical.
- Self-review only; no independent reviewer or production deployment in this task.
- After approved deployment, use GSC URL inspection and validate fixed 404s. Google recrawl/indexing is asynchronous and not guaranteed by this code change. Sitemap submission and GSC validation were not performed by this PR.

## Full article reading (2026-11-29)

The detail route now renders a validated snapshot of the public Naver article at the same existing slug. The original RSS/excerpt archive remains unchanged for listings, source identity and historical URL guards. A separate data/blog-content.json stores structured paragraphs, emphasis, links, quotes, image URLs/captions, tables and place information in source order. Naver scripts, event attributes, inline styling and embeds are not copied into the page; React renders text rather than raw source HTML.

Initial backfill: all 59 public articles; 2,816 nonempty source paragraphs/captions compared without missing text, 295 original image references retained. Photos still load from their original public hosts (not downloaded or stored locally), so third-party image availability remains a dependency. Naver-specific typography/layout and interactive map widgets are not duplicated; place names/addresses link to Naver Map. The original Naver article link remains available.

The hourly sync now collects missing full bodies before writing archive files. Exhausted transient body-fetch retries defer only new posts without a complete snapshot; other posts can still be collected. Deferred IDs appear in Actions warnings and are retried while present in RSS. A non-transient fetch failure, missing public article container, unsupported component or missing existing body stops the run before any files are written. Deferred posts are not persisted separately, so RSS rollover may require manual recovery. Existing content snapshots and slugs are never silently refreshed/deleted; source corrections require reviewed updates.

Validation: homepage lint (two pre-existing configuration warnings), typecheck, 16 regression tests and production build passed. All 59 local article URLs returned 200 with server-rendered bodies; an unknown slug returned 404. Five representative articles (latest, table, place, caption, oldest) were checked at 320/390/1024/1440px in light/dark modes (40 combinations): no horizontal overflow, missing sample images or page execution errors. No real inquiry submissions; no production deployment. Mobile tests are Chromium emulation, not physical-device certification.

## 2026-12-17 검색 색인 개선

12월 14일 Search Console 도메인 보고서에는 발견 후 미색인 46건, 크롤링 후 미색인 4건이 있었다. 표본에서 블로그 주소를 확인했으나 Google의 개별 제외 원인은 확정할 수 없다. 과거 404 여섯 주소는 12월 17일 운영 검사에서 모두 200이었다.

- 기존 보관 자료 → 제목 기반 대상 분류 → 주제별 안내와 사례 목록 → 글별 탐색 경로·관련 사례 및 구조화 데이터 → 사이트맵·렌더링 검사 순서로 연결한다. 분류되지 않은 글도 전체 목록과 사이트맵에 유지한다.
- 네이버 원문과 슬러그를 유지한다. 홈페이지 전용 요약은 lib/blog-topics.ts에서 원문 ID로 관리한다. 본문 변경 시 요약도 대조한다.
- 로컬 프로덕션 빌드에서 40개 테스트 및 75개 URL 검사 통과. Chrome 320·390·1440px에서 목록·세 주제·상세 표본의 가로 넘침을 확인했다. 색인 증가 여부는 배포 후 Search Console에서 사이트맵 재수집과 개별 URL의 Google 선택 표준 주소를 확인하고 이전 28일과 비교한다.
