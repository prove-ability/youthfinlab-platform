# Loop AI

[고정 스테이지](https://ai-stage.youthfinlab.com) · [Pages](https://youthfinlab-ai-stage.pages.dev)

Node 22.18 이상 또는 Node 24에서 모노레포의 공용 COMPANY를 불러옵니다. 별도 클라이언트 패키지 없이 HTML, CSS, JS를 단일 Cloudflare Pages Worker로 묶습니다.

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
