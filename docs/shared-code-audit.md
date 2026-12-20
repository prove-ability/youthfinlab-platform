# 공통 코드 점검 — 2026-11-29

범위: admin, stock-sim, finance-sim, homepage와 packages/*의 소스·import·설정.
이번 변경은 JSDoc/설명 주석과 점검 기록만 추가한다. 런타임 공통화, 인증 변경, 패키지 이동, 의존성 추가는 하지 않는다.
사용처는 소스 import/재수출 기준의 시점 기록이다. package.json에만 선언된 의존성과 실제 호출을 구분한다.

## 2026-12-01 반영 결과

#22에서 네 앱의 브랜드 자산과 회사 정보를 @repo/brand로 통합했다. stock-sim과 finance-sim은 @repo/utils의 studentQueryDefaults에서 조회·재시도 정책을 가져온다. QueryClient의 생성과 수명은 각 앱의 Provider가 관리한다. 홈페이지의 UI 컴포넌트 8개는 @repo/utils에서 cn을 직접 가져온다. 아래 표와 검증 기록은 11월 29일 점검 당시 기준이다.

## 이미 공통화된 코드

| 코드 | 실제 사용 앱 | 경계 |
| --- | --- | --- |
| ui/async-state | 관리자·주식·재무 | 로딩/실패/재시도/갱신 표시 |
| ui/brand-intro, brand.css | 관리자·주식·재무 | 홈페이지는 별도 스타일/자산 |
| ui/editorial.css | 관리자·주식·재무 | 앱별 layout에서 적용 |
| ui/market-event.css | 관리자·주식 | 재무·홈페이지 미사용 |
| ui/Button | 관리자·주식 | 관리자 로컬 Button과 공존 |
| ui/Input, Label | 주식 | 관리자 로컬 입력과 스타일/API 다름 |
| utils/cn | 관리자 직접, 관리자·주식 Button 경유 | 홈페이지에는 같은 구현의 로컬 cn 존재 |
| utils/finance-calculations | 관리자·재무 | 원 단위 포맷과 입력 단위 유지 계산을 구분 |
| db/index, schema | 관리자·주식·재무 | 서버 연결과 클라이언트 타입 경계 유지 |
| db/crisis-engine | 관리자: 생성, 주식 서버: 공개 데이터 선택 | 미래 가격 생성 코드를 학생 번들에 노출하면 안 됨 |
| db/market-scenario | 관리자·주식 | 클라이언트 안전 타입·표시 값 |
| hooks/useMounted, ui/Card, ui/Code | 네 앱에서 직접 사용 없음 | 선언/공개 export만으로 사용 중이라고 표기하지 않음 |

TS/TSX 모듈에는 파일 단위 JSDoc, 핵심 API에는 선언 인접 JSDoc을 추가했다.
CSS는 일반 설명 주석으로 표기했다. JSON 설정에는 주석을 넣지 않는다.
DB 스키마 소비자는 파일 단위이며 모든 테이블을 세 앱이 사용한다는 뜻이 아니다.
테스트·생성기·마이그레이션 스냅샷은 앱의 런타임 소비자로 집계하지 않는다.

## 추가 공통화 우선순위

| 우선순위 | 위치 | 권장 변경 | 영향/검증 |
| --- | --- | --- | --- |
| 1 | stock-sim/contexts/QueryProvider.tsx, finance-sim/contexts/QueryProvider.tsx | 학생용 Query 기본값·Provider 공통화 | 두 앱 설정은 주석 외 동일. 재시도 1회, mutation 재시도 0회, 탭/재연결 갱신 유지. 로그인/로그아웃 캐시와 거래 중복 요청 검증 |
| 2 | 두 게임 lib/auth.ts, lib/with-auth.ts, actions/qr-auth.ts | 서버 전용 검증 코어에 programType·세션 함수를 주입 | 클래스 종류·상태·QR 만료·오류 이유 유지. 주식의 지갑/초기 거래 생성은 앱에 유지. 교차 앱 로그인 차단 테스트 선행 |
| 3 | 두 게임 contexts/ToastContext.tsx 및 stock-sim/components/Toast.tsx | 큐/타이머 수명만 공통화, 표현은 주입 | 현재 표현과 자동 닫힘 구현이 달라 단순 복사 금지. 중복 ID·여러 알림·타이머 정리·스크린리더 검증 |
| 4 | admin/src/components/ui 및 packages/ui/src | Button/Input/Label API·variant를 비교해 단계적 통합 | 관리자 h-9/토큰 기반 Input과 공통 h-10/고정 색 Input이 다름. 전체 교체보다 화면별 시각 회귀 확인 필요 |
| 5 | homepage/lib/utils.ts ↔ packages/utils/src/cn.ts | 구현은 동일하나 독립 의존성을 유지할지 결정 | cn 한 함수 때문에 홈페이지가 재무 계산 패키지 변경에도 영향받는 결합이 생김. 필요 시 작은 독립 패키지/명시적 하위 경로 설계 |
| 6 | homepage 브랜드 자산·토큰 ↔ packages/ui | 자산·순수 토큰부터 공통화 검토 | 홈페이지 hero/다크모드/SEO와 앱의 브랜드 CSS를 통째로 합치지 않음. 이미지 원본 동일성·캐시 경로·색상 회귀 검증 |

관리자 app/providers.tsx는 학생용과 정책이 다르다: retry=false, focus 갱신=false, staleTime=60초.
학생 Provider와 무조건 통합하면 관리자 화면의 요청 정책이 바뀐다. 공통 factory를 만들더라도 앱별 설정을 명시해야 한다.
금액은 원/만원, 비율은 퍼센트/배수 계약이 달라 단순 함수명 유사성만으로 통합하지 않는다.

## 별도로 다뤄야 할 발견

- **세션 무결성 차이:** stock-sim/lib/session.ts는 쿠키 JSON을 그대로 User로 읽고, finance-sim/lib/session.ts는 HMAC 서명을 검증한다. 전자는 변조된 세션 payload를 함수 자체에서 거부하지 않는다. 실제 권한 영향은 액션별 검증까지 추적해야 한다. 공통화 전에 서버 저장형 또는 서명된 세션, 만료·스키마 검증, 앱별 쿠키 격리를 별도 보안 PR로 설계한다. 이번 점검에서 운영 세션을 조작하거나 인증 로직을 수정하지 않았다.
- **미사용 템플릿:** ui/Card는 create-turbo UTM과 URL 끝 따옴표가 남아 있다. 현재 앱 import가 없으므로 사용 전 API/링크 정리 또는 별도 제거를 권장한다.
- **사용하지 않는 선언:** @repo/hooks는 세 앱 package.json에 선언됐지만 useMounted 호출이 없다. 불필요한 선언은 배포 영향 범위를 넓히므로 제거 후보이나 이번에는 lockfile을 바꾸지 않는다.
- **설정 통합:** admin·stock-sim은 @repo/eslint-config/next-js를 직접 사용한다. finance-sim은 선언만 있고 앱 자체 ESLint 설정 파일이 없다. 홈페이지는 별도 설정이다. 설정 파일 부재와 상위 설정 상속을 구분하고 실제 lint 커맨드를 정비한 뒤 통합한다.
- **TypeScript:** admin·stock-sim·finance-sim은 @repo/typescript-config/nextjs.json을 확장한다. homepage는 독립 tsconfig를 유지한다. JSON 파일에는 JSDoc을 추가하지 않는다.

## 유지 규칙 및 검증

- 공통 API의 import를 추가/삭제할 때 해당 JSDoc의 직접·간접 사용 앱과 이 표를 함께 갱신한다.
- homepage가 공통 패키지를 사용하게 되면 package.json에도 workspace 의존성을 선언한다. 상대경로 우회로 워크스페이스 의존성 분석을 깨뜨리지 않는다.
- 서버 전용 DB·인증과 클라이언트 안전 타입/표현은 별도 경계를 유지한다.
- 이번 수정은 변경 전후 TS/TSX/JS의 주석 제거 출력, CSS의 주석 제거 내용이 동일한지 비교한다. 런타임 변경이 없으므로 운영 DB·거래·문의 전송 테스트는 하지 않는다.

검증 결과: 변경한 25개 소스/스타일 파일의 주석 제거 출력이 기준 커밋과 동일했다. git diff --check 통과, 기존 Vitest 4개 파일·56개 테스트 통과. 주석 전용 변경이므로 전체 앱 빌드와 브라우저 UI 재검증은 실행하지 않았다.
