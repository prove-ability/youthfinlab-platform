# Cloudflare 시험 환경

운영 DNS, Vercel 설정 및 운영 DB는 공유하지 않는다. GitHub Actions의 일회용 체크아웃에서만 trial/prepare.mjs를 사용한다. 원본 워크스페이스의 의존성이 바뀌면 시험용 잠금 파일도 pnpm 9.15.9로 재생성한다.

- 학생 앱은 yfl-stock-trial.sudoku.workers.dev, 관리자는 yfl-admin-trial.sudoku.workers.dev 전용이다.
- GitHub Actions에 CLOUDFLARE_API_TOKEN(해당 계정 Workers Scripts Edit), TRIAL_DATABASE_URL(별도 Neon stock_trial DB의 전용 역할), TRIAL_STACK_PROJECT_ID, TRIAL_STACK_PUBLISHABLE_CLIENT_KEY, TRIAL_STACK_SECRET_SERVER_KEY를 등록한다.
- 시험 DB에는 동일 스키마와 가상 학생만 사용한다. 운영 데이터 복제 금지. Stack 시험 프로젝트의 허용 주소에 관리자 시험 도메인을 추가한다. AI 키는 별도 연동 전까지 제공되지 않는다.
- 두 앱 모두 테스트와 workerd 검증을 통과해야 배포한다. 배포 순서는 학생, 관리자이며 두 배포가 원자적으로 처리되지 않는다. 한쪽만 바뀌면 Workers 배포 기록에서 해당 시험 Worker만 직전 버전으로 롤백한다.
- 로그인 전 경로와 정적 자산은 실제 Worker에 요청한다. 수업 및 거래 시나리오는 PGlite와 브라우저로 검증한다. 시험 계정으로 실제 로그인, 거래, Day 지급, 관리자 동작을 확인하기 전에는 운영 전환하지 않는다.
