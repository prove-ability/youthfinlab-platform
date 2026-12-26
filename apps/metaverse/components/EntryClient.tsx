"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { loginWithAccount, quickJoinMetaverse } from "@/actions/auth";
import {
  formatWon,
  GRADE_TRACK_META,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { AvatarPreview } from "@/components/metaverse/AvatarPreview";

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const TURNSTILE_ACTION = "metaverse_join";

const AVATAR_COLORS = [
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#f59e0b",
  "#ec4899",
  "#ef4444",
];

export function EntryClient({
  initialClassCode,
  initialGrade,
}: {
  initialClassCode: string;
  initialGrade: GradeTrack;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"quick" | "account">("quick");
  const [nickname, setNickname] = useState("");
  const [classCode, setClassCode] = useState(initialClassCode);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [gradeTrack, setGradeTrack] = useState<GradeTrack>(initialGrade);
  const [avatarColor, setAvatarColor] = useState("#3b82f6");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileScriptReady, setTurnstileScriptReady] = useState(false);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const needsTurnstile = Boolean(TURNSTILE_SITE_KEY) && mode === "quick";

  useEffect(() => {
    if (!needsTurnstile || !turnstileScriptReady) return;
    const container = turnstileContainerRef.current;
    const api = window.turnstile;
    if (!container || !api || turnstileWidgetIdRef.current !== null) return;

    turnstileWidgetIdRef.current = api.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      action: TURNSTILE_ACTION,
      theme: "light",
      callback: (token: string) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
      "error-callback": () => setTurnstileToken(""),
    });

    return () => {
      if (turnstileWidgetIdRef.current !== null) {
        window.turnstile?.remove?.(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
        setTurnstileToken("");
      }
    };
  }, [needsTurnstile, turnstileScriptReady]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (needsTurnstile && !turnstileToken) {
      setError("보안 확인이 완료될 때까지 잠시만 기다려 주세요.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res =
        mode === "quick"
          ? await quickJoinMetaverse({
              nickname,
              gradeTrack,
              classCode,
              avatarColor,
              turnstileToken: needsTurnstile ? turnstileToken : undefined,
            })
          : await loginWithAccount({
              loginId,
              password,
              classCode,
              gradeTrack,
              avatarColor,
            });

      if (!res.success) {
        setError(res.error);
        return;
      }

      router.push("/town");
      router.refresh();
    } catch {
      setError("입장 처리 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
      if (turnstileWidgetIdRef.current !== null) {
        window.turnstile?.reset(turnstileWidgetIdRef.current);
        setTurnstileToken("");
      }
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50/70 to-amber-50/70 p-4">
      {Boolean(TURNSTILE_SITE_KEY) && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => setTurnstileScriptReady(true)}
        />
      )}
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-emerald-900/10 bg-white shadow-2xl">
        {/* 상단 헤더 */}
        <div className="bg-gradient-to-r from-[#19391f] via-emerald-800 to-teal-700 px-6 py-6 text-white">
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
                YouthFinLab · 용돈 교육 메타버스
              </span>
              <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                유스핀 타운에 오신 걸 환영해요!
              </h1>
              <p className="mt-1 text-sm text-emerald-100">
                OX·단답 금융 퀴즈로 용돈을 벌고, 저축·이자·보험·마이룸으로 똑똑한 용돈 습관을 길러요.
              </p>
            </div>
            <div className="hidden rounded-2xl bg-white/15 p-2 backdrop-blur sm:block">
              <AvatarPreview color={avatarColor} size={76} />
            </div>
          </div>
        </div>

        {/* 본문 폼 */}
        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* 입장 모드 전환 */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("quick");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                mode === "quick"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              ⚡ 닉네임 / 수업코드 즉시 입장
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("account");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                mode === "account"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              🔑 수업 계정 로그인
            </button>
          </div>

          {/* 학년군 트랙 선택 */}
          <div>
            <label className="mb-2 block text-xs font-bold text-slate-700">
              1. 나에게 맞는 학년 트랙 선택
            </label>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(["elementary", "middle", "high"] as const).map((track) => {
                const meta = GRADE_TRACK_META[track];
                const active = gradeTrack === track;
                return (
                  <button
                    key={track}
                    type="button"
                    onClick={() => setGradeTrack(track)}
                    className={`rounded-2xl border-2 p-3 text-left transition-all ${
                      active
                        ? "border-emerald-600 bg-emerald-50/70 shadow-sm"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-slate-900">
                        {meta.label}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: meta.accentColor }}
                      >
                        {Math.round(meta.baseInterestRate * 100)}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-600">
                      {meta.description}
                    </p>
                    <p className="mt-1.5 text-[11px] font-semibold text-emerald-800">
                      시작 용돈 {formatWon(meta.startingCash)} ·{" "}
                      {meta.interestType === "simple" ? "단리" : "복리"}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 아바타 색상 + 입력 필드 */}
          <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
            <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <AvatarPreview color={avatarColor} size={68} />
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`아바타 색상 ${c}`}
                    onClick={() => setAvatarColor(c)}
                    className={`h-4 w-4 rounded-full ring-offset-1 ${
                      avatarColor === c ? "ring-2 ring-slate-900" : ""
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {mode === "quick" ? (
                <>
                  <div>
                    <label
                      htmlFor="mv-nickname"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      2. 타운에서 사용할 닉네임 *
                    </label>
                    <input
                      id="mv-nickname"
                      type="text"
                      required
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="예: 저축왕민수"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mv-class-code"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      3. 수업 코드 (선생님이 알려준 경우만 입력, 비우면 자유 체험)
                    </label>
                    <input
                      id="mv-class-code"
                      type="text"
                      value={classCode}
                      onChange={(e) =>
                        setClassCode(e.target.value.toUpperCase())
                      }
                      placeholder="예: ABC123 (미입력 시 자유 체험방)"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="mv-account-class-code"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      수업 코드 *
                    </label>
                    <input
                      id="mv-account-class-code"
                      type="text"
                      required
                      value={classCode}
                      onChange={(e) =>
                        setClassCode(e.target.value.toUpperCase())
                      }
                      placeholder="6자리 수업 코드"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm uppercase"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="mv-login-id"
                        className="mb-1 block text-xs font-bold text-slate-700"
                      >
                        학생 아이디 *
                      </label>
                      <input
                        id="mv-login-id"
                        type="text"
                        autoComplete="username"
                        required
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="mv-password"
                        className="mb-1 block text-xs font-bold text-slate-700"
                      >
                        비밀번호 *
                      </label>
                      <input
                        id="mv-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {needsTurnstile && (
            <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-slate-50/80 px-4 py-3 ring-1 ring-slate-200/70">
              <div ref={turnstileContainerRef} />
              {!turnstileToken && (
                <p className="text-[11px] text-slate-500">
                  자동 봇 입장을 방지하기 위해 보안 확인을 진행하고 있어요.
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (needsTurnstile && !turnstileToken)}
            className="w-full rounded-2xl bg-[#19391f] py-3.5 text-base font-extrabold text-white shadow-lg transition-all hover:bg-emerald-900 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "유스핀 타운으로 이동 중..." : "🚀 유스핀 타운 입장하기"}
          </button>
        </form>
      </div>
    </main>
  );
}
