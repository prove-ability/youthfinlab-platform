# 모의투자 시험 배포

## 푸시 전 검사

루트에서 pnpm 9.15.9로 `pnpm install --frozen-lockfile`을 실행하면 Husky가 설치된다. Chrome과 `pnpm exec playwright install webkit`이 필요하다. `pnpm run test:pre-push`로 같은 검사를 수동 실행할 수 있다.

- 모의투자 회귀 및 Worker 연결 풀, 모바일 안내 화면과 학생·강사 수업 흐름을 검사한다.
- Windows Application Control이 WebKit 실행을 차단하는 경우(0xC0E90002)에는 iPhone 화면 크기로 Chrome에서 실행하고 경고를 표시한다. 이 경우 실제 WebKit 호환성은 별도로 확인한다.
- Git 훅은 현재 작업 폴더에서 동작한다. GitHub 웹 편집, 훅을 설치하지 않은 클론, 훅을 우회한 푸시에는 적용되지 않는다.

## Cloudflare Workers Builds

저장소 루트에서 Git 연동으로 배포한다. main에 각 앱이나 공용 패키지, trial, 의존성 설정 변경이 들어오면 해당 Worker가 독립적으로 빌드된다. PR 브랜치와 운영 DNS에는 배포하지 않는다.

| Worker | 빌드 명령 | 배포 명령 |
|---|---|---|
| yfl-stock-trial | bash trial/build.sh stock-sim | bash trial/deploy.sh stock-sim |
| yfl-admin-trial | bash trial/build.sh admin | bash trial/deploy.sh admin |

두 트리거에 NODE_VERSION=22, PNPM_VERSION=9.15.9, SKIP_DEPENDENCY_INSTALL=1, HUSKY=0, NEXT_TELEMETRY_DISABLED=1, YFL_TRIAL_WORKER(해당 Worker 이름), NEXT_PUBLIC_WEB_APP_URL=https://yfl-stock-trial.sudoku.workers.dev 를 설정한다. prepare.mjs는 일회용 빌드 디렉터리에서만 사용한다. 앱 의존성이 바뀌면 trial/pnpm-lock.yaml도 갱신한다.

Workers Builds의 빌드 변수에 다음 값을 등록한다.

- 공통 비밀값 TRIAL_DATABASE_URL은 운영과 분리한 Neon stock_trial DB 전용 역할을 사용한다. 동일 스키마와 가상 학생만 사용한다.
- 관리자 공개값 NEXT_PUBLIC_STACK_PROJECT_ID, NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY와 비밀값 TRIAL_STACK_SECRET_SERVER_KEY는 시험용 Stack 프로젝트를 사용한다. 허용 주소에 https://yfl-admin-trial.sudoku.workers.dev 를 추가한다.
- 배포 스크립트가 Worker 이름과 대상 DB를 검증한 뒤 런타임 비밀값을 전달한다. AI 키는 별도 설정이 필요하다.
- 두 배포는 독립적이다. 한쪽만 바뀌면 Workers 배포 기록에서 해당 시험 Worker만 이전 버전으로 롤백한다.

## Worker 실행 검증

workerd를 실행할 수 있는 환경에서 각 앱의 로컬 Worker를 8787 포트에 띄운 뒤 루트에서 `node trial/smoke.mjs http://127.0.0.1:8787 stock-sim` 또는 마지막 인자를 admin으로 바꿔 검사한다. 학생 앱에는 `node trial/browser.mjs`도 실행한다. 실제 시험 계정 로그인, 거래, Day 지급, 관리자 기능을 확인하기 전에는 운영 전환하지 않는다.
