# PROVE

[고정 스테이지](https://ai-stage.youthfinlab.com) · [Pages](https://youthfinlab-ai-stage.pages.dev)

Node 20.6 이상에서 (기본 TypeScript 지원이 없으면 루트 tsx 사용) 모노레포의 공용 COMPANY를 불러옵니다. 별도 클라이언트 패키지 없이 HTML, CSS, JS를 단일 Cloudflare Pages Worker로 묶습니다.

```sh
pnpm --filter youthfinlab-ai check
cd apps/ai-studio
pnpm dlx wrangler@4 pages dev dist
```

stage/ai-studio 브랜치에서 빌드 후 스테이지 전용 Pages 프로젝트에 직접 배포합니다. Git 푸시로 자동 배포되지 않습니다.

```sh
pnpm dlx wrangler@4 pages deploy dist --project-name youthfinlab-ai-stage --branch stage/ai-studio
```

스테이지 주소는 공개되며 검색 제외를 요청합니다. DNS는 Vercel에서 ai-stage CNAME만 Pages로 연결합니다. 사이트의 실제 문의는 기존 홈페이지의 교육 문의 API를 통해 운영 Notion에 기록되고 Slack 알림으로 전달됩니다. 별도 시크릿은 필요 없습니다. 테스트는 모의 응답만 사용하며, 수동 전송은 승인된 테스트 데이터로만 진행하세요. Notion 저장 후 Slack 실패 가능성이 있어 재시도하지 않습니다.

운영 전 강의 내용과 개인정보 보유 기간을 확인하고 스테이지 안내, 문의 접두어, 검색 제외 설정을 검토하세요.

## 검증 범위

- `pnpm --filter youthfinlab-ai check`로 빌드 후 배포 파일에서 입력 검증, 오류 응답, 과정 매핑, CSP 해시, 사업자 표시를 검사합니다.
- `pnpm --filter youthfinlab-ai check:browser` 실행 뒤 `apps/ai-studio/dist-check/index.html`을 Chrome에서 열면 320, 390, 768, 1024, 1440px에서 테스트가 시작됩니다. 각 프레임 위에 PASS가 표시되는지 확인하세요. 테스트는 네트워크 요청을 차단하고 모의 응답으로 성공, 입력 오류, 전송 실패와 중복 클릭을 확인합니다.
- 문의 결과가 불명확하면 해당 화면에서 재제출을 막습니다. 새로고침이나 다른 기기에서 보낸 요청은 중복 제거하지 않습니다. 홈페이지 API에서 Notion 저장과 Slack 전송을 분리해 추적하기 전에는 실패한 문의를 자동으로 재전송하지 마세요.

## 화면 디자인과 접근성

[Apple Design](https://github.com/dickwu/apple-design-skill)과 [Liquid Glass](https://github.com/jcm-developer/liquid-glass-components)를 참고해 PROVE의 녹색과 실습지 모티프에 맞췄습니다. 빌드와 실행에는 별도 스킬 설치가 필요 없습니다. 재사용한 코드의 MIT 고지는 refraction.js에 포함합니다.

- 유리 효과는 상단 탐색과 모바일 하단 메뉴에 사용합니다. 굴절이 지원되지 않는 환경에서는 CSS로 흐림과 가장자리 반사를 표현합니다.
- glass.css에서 다크 모드와 고대비, 투명도 및 동작 줄이기를 관리합니다. 변경 후 좁은 화면에서 과정 선택 표시와 문의 입력 중 하단 메뉴 동작도 확인하세요.

## 접근성 회귀 점검

- 첫 Tab에서 본문 바로가기가 보이고 Enter 후 다음 Tab으로 첫 상담 링크에 도착하는지 확인합니다.
- 키보드로 상단 바이브 코딩 링크를 열면 해당 과정 버튼으로 초점이 이동해야 합니다. AI 교육으로 돌아가면 첫 과정이 선택됩니다.
- 실습지 비교 버튼에서 초안과 수정 내용을 번갈아 표시하고 화면 낭독기에서 변경된 문장을 확인합니다.
- 스테이지의 noindex는 의도한 설정입니다. Lighthouse 측정 시 SEO의 색인 항목과 성능의 네트워크 지연을 분리해서 기록합니다.
