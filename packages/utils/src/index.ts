/**
 * @file 클래스명 병합·재무 계산·학생 앱 조회 설정·메타버스 도메인 유틸의 공개 진입점.
 * @remarks 사용처 확인: 2026-12-26. 직접 사용: admin, finance-sim, stock-sim, metaverse. 두 학생 앱은 studentQueryDefaults를 가져온다. homepage는 cn을 직접 사용한다.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
export * from "./cn";
export * from "./finance-calculations";
export * from "./student-query-defaults";
export * from "./metaverse";
