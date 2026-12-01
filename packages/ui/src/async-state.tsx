/**
 * @file 로딩·실패·갱신 상태 공통 UI.
 * @remarks 사용처 확인: 2026-11-29. 직접 사용: admin, stock-sim, finance-sim. homepage 미사용.
 * @see docs/shared-code-audit.md — 변경 시 실제 import와 사용처 주석을 함께 갱신.
 */
"use client";
import "./async-state.css";

/** @remarks 사용 앱: admin, stock-sim, finance-sim. 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
export function LoadingState({
  label = "화면을 불러오는 중…",
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact ? "yfl-async-state yfl-async-compact" : "yfl-async-state"
      }
    >
      <progress className="yfl-loading-progress" aria-label={label} />
      <p role="status">{label}</p>
    </div>
  );
}

/** @remarks 사용 앱: admin, stock-sim, finance-sim. 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
export function LoadError({
  onRetry,
  retrying = false,
  hasData = false,
}: {
  onRetry: () => unknown;
  retrying?: boolean;
  hasData?: boolean;
}) {
  return (
    <div className="yfl-load-error">
      <p role="alert">
        {hasData
          ? "최신 정보를 불러오지 못했습니다. 이전 내용을 표시하고 있습니다."
          : "정보를 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요."}
      </p>
      <button
        type="button"
        onClick={() => {
          if (!retrying) void onRetry();
        }}
        disabled={retrying}
        aria-busy={retrying}
      >
        {retrying ? "다시 불러오는 중…" : "다시 시도"}
      </button>
    </div>
  );
}

/** @remarks 사용 앱: admin, stock-sim, finance-sim. 실제 import 기준이며 패키지 선언만으로 판단하지 않음. */
export function RefreshStatus({ active }: { active: boolean }) {
  return (
    <p className="yfl-refresh-status" role="status" aria-live="polite">
      {active ? "최신 정보를 불러오는 중…" : ""}
    </p>
  );
}
