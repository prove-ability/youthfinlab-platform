# PROVE

[스테이지](https://stage.proveailab.dev) · [기존 주소](https://ai-stage.youthfinlab.com) · [Pages](https://prove-ai-git-stage.pages.dev)

Node 20.6 이상에서 모노레포 루트의 TypeScript, tsx, Vite와 공용 COMPANY를 사용합니다. 루트에서 pnpm install 후 아래 명령을 실행합니다. Vite는 빌드에만 사용하며 배포 결과는 단일 Cloudflare Pages Worker입니다.

## 코드 위치

- 직접 관리하는 실행 코드와 빌드·테스트 도구는 모두 TypeScript입니다. `dist/_worker.js`와 브라우저 스크립트는 빌드 산출물입니다.
- `build.ts`와 `bundle.ts`가 앱을 빌드합니다. `checks.ts`는 빌드된 Worker를 검사하며, `browser-check.ts`는 `tests/`의 모의 전송 및 브라우저 검사를 묶습니다. 굴절 효과는 `src/ui/refraction.ts`에서 관리합니다.

- `index.html`이 `src/components`의 섹션를 조합합니다. 각 섹션의 동작은 `src/ui`에 두고 `src/client.ts`에서 연결합니다.
- `src/styles/tokens.css`에서 색상, 글꼴, 모서리, 유리 효과 및 전환 값을 조정합니다. `style.css`와 `glass.css`가 이를 사용합니다.
- 첫 화면의 LOOP, FLOW, WAVE 그래픽은 `src/ui/sculpture.ts`에서 그립니다. 카드뉴스 실습지는 수업 예시 섹션에 있습니다.
- `src/domain`에 강의 목록, 예산, 입력 길이 제한, 전화번호 정규화와 검증을 둡니다. DOM과 전송처에 의존하지 않습니다.
- `src/api`는 브라우저 전송 모듈과 요청 타입, 경로 및 결과를 정의합니다. `src/server/inquiry.ts`는 요청을 검사한 후 주입받은 전송 함수를 호출합니다.
- 현재 전송처의 형식 변환과 전송은 `src/server/education.ts`에서만 합니다. 전송처를 교체할 때는 Deliver를 구현하고 `src/server/worker.ts`에서 연결합니다. 결과가 불확실하면 재시도하지 않습니다.

## 로컬 실행

```sh
pnpm --filter youthfinlab-ai check-types
pnpm --filter youthfinlab-ai check
cd apps/ai-studio
pnpm dlx wrangler@4 pages dev dist
```

Cloudflare Pages Git 연동으로 stage에 푸시하면 prove-ai-git-stage에서 자동 빌드합니다. stage.proveailab.dev에서 최신 성공 배포를 확인합니다. 이전 ai-stage.youthfinlab.com은 기존 직접 업로드 프로젝트에 유지합니다. 미리보기 브랜치 배포는 꺼 둡니다.

스테이지 주소는 공개되며 검색 제외를 요청합니다. DNS는 Vercel에서 ai-stage CNAME만 Pages로 연결합니다. 사이트의 문의 원문은 해당 환경의 KV에 저장하고 기존 홈페이지 API를 통해 접수번호와 과정 정보만 운영 Notion과 Slack에 전달합니다. 별도 시크릿은 필요 없습니다. 테스트는 모의 응답만 사용하며, 수동 전송은 승인된 테스트 데이터로만 진행하세요. Notion 저장 후 Slack 실패 가능성이 있어 재시도하지 않습니다.

운영 전 강의 내용과 개인정보 보유 기간을 확인하고 스테이지 안내, 문의 접두어, 검색 제외 설정을 검토하세요.

## 검증 범위

- `pnpm --filter youthfinlab-ai check`로 빌드 후 배포 파일에서 입력 검증, 오류 응답, 과정 매핑, CSP 해시, 사업자 표시를 검사합니다.
- `pnpm --filter youthfinlab-ai check:browser` 실행 뒤 `apps/ai-studio/dist-check/index.html`을 Chrome에서 열면 320, 390, 768, 1024, 1440px 홈과 375px 작업실에서 테스트가 시작됩니다. 각 프레임 위에 PASS가 표시되는지 확인하세요. 테스트는 네트워크 요청을 차단하고 모의 응답으로 성공, 입력 오류, 전송 실패와 중복 클릭을 확인합니다.
- 모션 성능만 검사하려면 같은 로컬 테스트 페이지에 `?motion=390` (지원 폭: 320, 390, 768, 1024, 1440)을 붙여 단일 iframe으로 실행합니다. 결과 요소의 `data-motion`에 6회 전환의 RAF 간격 P95·최대값·첫 콜백 완료 시간·총 전환 시간·추정 누락 프레임이 JSON으로 기록됩니다. RAF 결과는 실제 화면 표시 시점이나 GPU 처리 시간과 동일하지 않습니다. 실제 Android/iOS 기기와 Safari에서도 확인하고, 동작 줄이기 설정에서는 측정이 생략되는지 확인합니다.
- 문의 결과가 불명확하면 해당 화면에서 재제출을 막습니다. 새로고침이나 다른 기기에서 보낸 요청은 중복 제거하지 않습니다. 홈페이지 API에서 Notion 저장과 Slack 전송을 분리해 추적하기 전에는 실패한 문의를 자동으로 재전송하지 마세요.

## 화면 디자인과 접근성

[Apple Design](https://github.com/dickwu/apple-design-skill)과 [Liquid Glass](https://github.com/jcm-developer/liquid-glass-components)를 참고해 기존 Loop AI의 파란색과 두 고리 로고, PROVE의 실습지 모티프에 맞췄습니다. 빌드와 실행에는 별도 스킬 설치가 필요 없습니다. 두 MIT 고지는 THIRD_PARTY_NOTICES.txt에서 관리하고 배포 스크립트에도 포함합니다.

- 유리 효과는 상단 탐색과 모바일 하단 메뉴에 사용합니다. 굴절이 지원되지 않는 환경에서는 CSS로 흐림과 가장자리 반사를 표현합니다.
- 시스템 다크 모드에서도 밝은 배경을 유지하며 tokens.css에서 흰색 밝기를 낮춥니다. glass.css에서 고대비, 투명도 및 동작 줄이기를 관리합니다. 변경 후 좁은 화면에서 과정 선택 표시와 문의 입력 중 하단 메뉴 동작도 확인하세요.

## 접근성 회귀 점검

- 첫 Tab에서 본문 바로가기가 보이고 Enter 후 다음 Tab으로 첫 상담 링크에 도착하는지 확인합니다.
- 과정 상세의 뒤로 가기 링크는 홈의 해당 과정 버튼으로 초점을 이동합니다. 작업실에서 게임과 카드뉴스를 키보드로 조작할 수 있습니다.
- 실습지 비교 버튼에서 초안과 수정 내용을 번갈아 표시하고 화면 낭독기에서 변경된 문장을 확인합니다.
- 스테이지의 noindex는 의도한 설정입니다. Lighthouse 측정 시 SEO의 색인 항목과 성능의 네트워크 지연을 분리해서 기록합니다.

## 과정과 작업실

- `pages.ts`에서 홈, `/courses/vibe`, `/courses/video`, `/courses/instagram`, `/work`의 내용을 생성합니다. Worker는 요청한 경로의 본문만 공통 HTML에 삽입합니다. 문의 API는 별도 경로에 있습니다.
- `src/ui/examples.ts`에서 세로형 모션 그래픽, 카드뉴스와 짝 맞추기 게임을 제어합니다. 인스타그램은 외부 계정 링크만 제공하고 추적 스크립트를 불러오지 않습니다.
- 커리큘럼을 변경한 뒤 앱 디렉터리에서 `node --import tsx brochure.ts`를 실행하고 `dist-check/brochure.html`을 Chromium으로 엽니다. Noto Sans CJK KR을 설치하고 A4, 여백 없음, 배경 그래픽 켜기, 머리글과 바닥글 끄기로 PDF를 인쇄합니다. 8쪽의 페이지 나눔과 문의 이메일을 검수하고 `PROVE-AI.pdf`를 교체한 뒤 다시 빌드합니다.

## 공식 사이트

공식 주소는 https://proveailab.dev 이며 별도 Pages 프로젝트 prove-ai-git-production에서 main 변경만 자동 배포합니다. GitHub Actions 토큰은 사용하지 않습니다. 두 프로젝트 모두 저장소 루트에서 Node 24, pnpm 9.15.9로 pnpm --filter youthfinlab-ai check를 실행하고 apps/ai-studio/dist를 게시합니다. 운영 전 개인정보 보유 기간과 안내문을 검토하세요.

contact@proveailab.dev는 Cloudflare Email Routing 수신 전용입니다. 강사 이메일은 공개하지 않습니다. 공식 호스트 외에는 검색 제외와 문의의 스테이지 표시를 유지합니다.

### 배포 확인

- stage 푸시 후 Cloudflare Pages의 prove-ai-git-stage에서 배포 커밋과 원격 stage의 SHA가 같은지 확인합니다. 수동 재배포는 자동 연동 검증에 포함하지 않습니다.
- stage.proveailab.dev에서 검색 제외, 스테이지 안내, 대표 이메일 링크와 소개서 다운로드를 확인합니다. 실제 문의는 전송하지 않습니다.
- 운영 배포는 main 반영 후 prove-ai-git-production에서 확인합니다. 검증 목적으로 main을 변경하지 않습니다.

## PROVE 문의 보관
Pages의 INQUIRIES 바인딩은 각각 prove-ai-inquiries-production, prove-ai-inquiries-stage를 사용한다. 원문은 KV에만 저장하고 접수 시각부터 2,592,000초 후 만료시킨다. 공개 조회 경로는 없다. Slack 또는 Notion의 접수번호 전체를 해당 Cloudflare KV에서 검색해 조회한다. 알림에 실패해도 원문이 저장될 수 있으므로 KV 목록을 확인한다. 이메일, 기존 기록, 별도로 복사한 자료는 자동 만료 대상이 아니다.
