# 유스핀랩 홈페이지 교육 문의 측정

## 운영 설정

웹 스트림은 https://www.youthfinlab.com 에 한정한다. 유스핀랩 홈페이지 속성 570798550의 공개 측정 ID는 G-6T640C2X6Y다. NEXT_PUBLIC_GA4_ID로 덮어쓸 수 있고 빈 문자열로 설정한 뒤 재배포하면 태그가 비활성화된다. 다른 Firebase 속성이나 측정 프로토콜 비밀 키를 사용하지 않는다. 향상된 측정은 끄고 페이지 조회와 문의 흐름을 직접 보낸다. 광고 개인 최적화와 Google 신호는 사용하지 않는다.

방문 분석에 동의해야 태그를 로드한다. 방문자가 거부해도 문의를 저장한다. 하단 방문 분석 설정에서 선택을 바꿀 수 있다. 분석용 쿠키는 최대 90일이며 방문 시 갱신된다. 현재 탭의 방문 정보는 30분간 활동이 없으면 초기화한다. 방문 중간에 동의하면 동의한 시점부터의 정보만 사용한다. 다른 방문이나 다른 기기를 하나로 합치지 않는다.

## 채널별 확인

GA4 보고서의 트래픽 획득에서 세션 소스/매체별 세션 수와 주요 이벤트 generate_lead를 선택한다. 같은 기간의 전체 세션 중 이 이벤트가 하나 이상 발생한 세션의 비율이 문의 세션 전환율이다. 이벤트 수는 문의 건수 분석에 사용하고 순 사용자 수로 해석하지 않는다.

탐색의 유입경로 탐색에서 page_view → inquiry_click → inquiry_start → inquiry_submit → generate_lead 순으로 확인한다. 문의 페이지로 바로 들어오면 클릭 단계를 건너뛰므로 열린 유입경로로도 확인한다. inquiry_error는 저장 확인에 실패한 요청이다. 실패 후 재시도할 수 있다. 문의 관련 이벤트 가운데 generate_lead만 주요 이벤트로 지정한다. 유스핀랩 GA4의 맞춤 정의에서 문의 유입 출처, 문의 유입 매체, 문의 유입 캠페인, 문의 첫 방문 경로를 이벤트 범위로 등록했다. 탐색에서 이벤트 이름을 generate_lead로 필터링하고 이 측정기준별 이벤트 수를 비교한다. 기존 폼 자동 이벤트를 합산하지 않는다.

동의한 경우에 한해 Notion 접수 페이지 본문과 Slack 알림에 홈페이지 유입 정보를 추가한다. lead_source, lead_medium, lead_campaign, entry_path는 허용된 값만 저장한다. Google의 세션 기여 분석과 자체 분류는 다를 수 있다. 새 캠페인 유입, 광고 차단, 동의 거부, 브라우저 종료, 리퍼러 생략 등에 유의한다. direct에는 출처를 알 수 없는 방문이 포함된다. URL 매개변수는 방문자가 바꿀 수 있어 확정적인 계약 근거가 아니다.

## 외부 채널용 예시 링크

- [네이버 블로그에서 학교 교육 사례로](https://www.youthfinlab.com/blog/topics/school?utm_source=naver_blog&utm_medium=referral&utm_campaign=school)
- [인스타그램 프로필에서 홈페이지로](https://www.youthfinlab.com/?utm_source=instagram&utm_medium=social&utm_campaign=profile)
- [카카오톡에서 교육 문의로](https://www.youthfinlab.com/education-inquiry?utm_source=kakao&utm_medium=social&utm_campaign=education)
- [뉴스레터에서 기업 사례로](https://www.youthfinlab.com/blog/topics/workplace?utm_source=newsletter&utm_medium=email&utm_campaign=workplace)

URL에는 이름, 연락처, 기관명 등 개인정보를 넣지 않는다. 내부 링크에는 캠페인 매개변수를 넣지 않는다. 유입 분류 목록은 lib/attribution.ts에서 관리한다.

## 검증과 장애 대응

홈페이지 디렉터리에서 NEXT_PUBLIC_GA4_TEST=local 및 NEXT_PUBLIC_GA4_ID=G-TEST000000을 로컬 빌드에만 지정한다. pnpm run build 후 pnpm exec next start -H 127.0.0.1 -p 14365로 서버를 실행하고 별도 터미널에서 node scripts/check-inquiry-analytics.mjs를 실행한다. Chrome과 저장소 루트 Playwright 의존성이 필요하다. 이 테스트는 문의 API와 Google 스크립트를 가로채며 실제 문의를 전송하지 않는다.

Notion 저장 성공이 접수 기준이다. INQUIRY_SAVED_SLACK_FAILED가 있으면 Notion에 저장된 문의를 확인하고 Slack 웹훅을 점검한다. 저장 확인 실패는 INQUIRY_SAVE_FAILED로 구분한다. 서버 응답이 유실되거나 다른 탭에서 재시도한 경우까지 중복 제거하지는 않는다. 실제 접수 총계는 Notion에서 테스트와 중복을 제외해 집계한다. 전화, 채널톡 상담과 계약 체결은 이 지표에 포함되지 않는다.

## 문의 이탈과 다른 연락 경로

필수 항목 등 입력 검증 실패는 `inquiry_validation_error`로 구분한다. 고객지원 전화와 이메일 클릭은 `contact_phone_click`, `contact_email_click`, 채널톡 열기는 `contact_chat_click`으로 측정한다. 클릭만으로 실제 통화, 발송, 상담 여부를 알 수 없으므로 문의 전환에서 제외한다.

## 네이버 블로그 게시용 링크

외부 블로그에서 홈페이지로 연결할 때만 사용한다. 링크에는 개인 정보나 문의 내용을 넣지 않는다. 홈페이지 내부 링크, RSS, 사이트맵에는 원래 주소를 유지한다.

- [프로필](https://www.youthfinlab.com/?utm_source=naver_blog&utm_medium=referral&utm_campaign=profile)
- [청소년](https://www.youthfinlab.com/blog/topics/school?utm_source=naver_blog&utm_medium=referral&utm_campaign=school)
- [청년](https://www.youthfinlab.com/blog/topics/young-adults?utm_source=naver_blog&utm_medium=referral&utm_campaign=young_adults)
- [임직원](https://www.youthfinlab.com/blog/topics/workplace?utm_source=naver_blog&utm_medium=referral&utm_campaign=workplace)
- [모의투자](https://www.youthfinlab.com/mock-investment?utm_source=naver_blog&utm_medium=referral&utm_campaign=investment)
- [교육 문의](https://www.youthfinlab.com/education-inquiry?utm_source=naver_blog&utm_medium=referral&utm_campaign=education)

## 방문자 유형별 분석

운영 주소 https://www.youthfinlab.com/analytics-device 에서 브라우저별로 내부 01 또는 내부 02를 선택한다. 개발 검증에는 개발·테스트를 선택한다. 등록 해제 시 일반 방문자로 돌아간다. 동일 브라우저 프로필을 공유하면 마지막 설정을 함께 사용한다. 다른 기기나 사이트 데이터 삭제 후에는 다시 등록한다.

설정은 방문 분석 동의를 대신하지 않는다. 동의한 브라우저에서만 이벤트 범위 visitor_type에 external, internal_01, internal_02, test 중 하나를 전송한다. 공개 설정 페이지에서 직접 선택하는 분류이므로 본인 인증에 사용할 수 없다. 등록 페이지는 사이트맵과 분석 대상에서 제외한다.

GA4 보고서에서 비교 추가 → 일반 방문자 · 내부 및 테스트 제외를 적용하고 모든 사용자 비교를 해제한다. 이벤트 이름별 이벤트 수에서 generate_lead는 저장에 성공한 문의 건수다. 내부 01과 내부 02를 비교에 추가하면 각 유형을 별도로 볼 수 있다. 유형이 없는 과거 이벤트도 일반 방문자 비교에서 빠진다. 필터링은 기존 기록을 지우지 않는다.
