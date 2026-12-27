"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { loginWithAccount, quickJoinMetaverse } from "@/actions/auth";
import {
  createRandomFreeAvatarStyle,
  formatWon,
  GRADE_TRACK_META,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
} from "lucide-react";
import { AvatarPreview } from "@/components/metaverse/AvatarPreview";
import { AvatarWardrobeModal } from "@/components/modals/AvatarWardrobeModal";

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
  const [avatarColor, setAvatarColor] = useState("#2563EB");
  const [equipped, setEquipped] = useState<EquippedCosmetics>({
    hair: "hair-bob",
    hairColor: "#3B2822",
    outfit: "outfit-uniform",
  });
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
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
      theme: "dark",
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

  const handleRandomAvatar = () => {
    const next = createRandomFreeAvatarStyle();
    setAvatarColor(next.avatarColor);
    setEquipped(next.equipped);
  };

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
              equipped,
              turnstileToken: needsTurnstile ? turnstileToken : undefined,
            })
          : await loginWithAccount({
              loginId,
              password,
              classCode,
              gradeTrack,
              avatarColor,
              equipped,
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
    <main className="relative min-h-dvh overflow-x-hidden bg-[#050A15] text-white selection:bg-blue-500/30">
      {Boolean(TURNSTILE_SITE_KEY) && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => setTurnstileScriptReady(true)}
        />
      )}

      {/* 웅장한 핀테크 건축 배경 레이어 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(29,99,255,0.22),rgba(16,185,129,0.06)_48%,transparent_75%)] blur-2xl" />
        <div className="absolute right-[-10%] bottom-[-20%] h-[420px] w-[620px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.14),transparent_70%)] blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
      </div>

      {/* 상단 네비게이션 바 */}
      <header className="relative z-10 border-b border-white/10 bg-[#050A15]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 font-black tracking-tighter text-white shadow-lg shadow-blue-900/40 ring-1 ring-white/20">
              YF
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-white">
                  YOUTHFINLAB
                </span>
                <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-blue-300 ring-1 ring-blue-400/30">
                  CAMPUS METAVERSE
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                청소년 실전 금융·용돈 교육 플랫폼
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span>2F 체육관 · 1F 캠퍼스 운영 중</span>
          </div>
        </div>
      </header>

      {/* 메인 와이드 스플릿 히어로 */}
      <div className="relative z-10 mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-12">
        {/* 좌측: 웅장한 브랜드 히어로 + 실시간 캐릭터 쇼케이스 */}
        <section className="space-y-6 lg:col-span-6">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-blue-400 uppercase">
              YOUTHFINLAB SCHOOL METAVERSE
            </p>
            <h1 className="mt-3 text-3xl leading-[1.18] font-black tracking-tight text-white sm:text-4xl lg:text-[42px]">
              학교 캠퍼스에서 완성하는
              <span className="mt-1 block bg-gradient-to-r from-blue-400 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                실전 용돈 금융 메타버스
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              2층 체육관 OX 퀴즈와 금융 교실, 학생 중앙은행의 단리·복리 저축까지.
              계단을 오르내리며 친구들과 함께 합리적인 소비와 자산 관리를 경험하세요.
            </p>
          </div>

          {/* 라이브 아바타 쇼케이스 포디엄 */}
          <div className="overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-br from-[#0D1A33]/95 via-[#0B152A]/95 to-[#070E1D]/95 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <div className="relative flex h-40 w-40 shrink-0 items-center justify-center rounded-2xl border border-blue-400/25 bg-[radial-gradient(circle_at_50%_40%,rgba(37,99,235,0.34),rgba(7,14,29,0.85)_72%)] shadow-inner">
                <AvatarPreview
                  color={avatarColor}
                  equipped={equipped}
                  size={146}
                />
                <span className="absolute bottom-2 rounded-full bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-blue-200 ring-1 ring-white/15">
                  {nickname.trim() || "MY AVATAR"}
                </span>
              </div>

              <div className="flex-1 text-center sm:text-left">
                <span className="inline-flex items-center rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/25">
                  ALL FREE AVATAR STUDIO
                </span>
                <h2 className="mt-2 text-lg font-bold text-white">
                  나만의 캠퍼스 캐릭터 꾸미기
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  6종 헤어·교복·바시티 점퍼·베레모·토끼 귀·반려 펫까지 모든 스타일이 무료입니다.
                  입장 후에도 좌측 하단에서 언제든 바꿀 수 있어요.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    onClick={() => setWardrobeOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-blue-950/50 hover:bg-blue-500"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    무료 스타일 꾸미기
                  </button>
                  <button
                    type="button"
                    onClick={handleRandomAvatar}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    랜덤 코디
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 캠퍼스 핵심 지표 3종 */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <Building2 className="h-4 w-4 text-blue-400" />
              <p className="mt-2 text-base font-extrabold tabular-nums text-white">
                2F 체육관
              </p>
              <p className="text-[11px] text-slate-400">계단 이동 · OX 아레나</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <GraduationCap className="h-4 w-4 text-emerald-400" />
              <p className="mt-2 text-base font-extrabold tabular-nums text-white">
                3단계 트랙
              </p>
              <p className="text-[11px] text-slate-400">초등 · 중등 · 고등</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <ShieldCheck className="h-4 w-4 text-sky-400" />
              <p className="mt-2 text-base font-extrabold tabular-nums text-white">
                실시간 연동
              </p>
              <p className="text-[11px] text-slate-400">학급 리포트 · TV 현황판</p>
            </div>
          </div>
        </section>

        {/* 우측: 업비트 톤 입장 콘솔 */}
        <section className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-white/12 bg-[#0B1426]/95 shadow-[0_28px_90px_rgba(0,0,0,0.6)] backdrop-blur-xl">
            <div className="border-b border-white/10 px-6 py-4">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#060C18] p-1 ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setMode("quick");
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all ${
                    mode === "quick"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  닉네임 / 수업코드 입장
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("account");
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all ${
                    mode === "account"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  수업 계정 로그인
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {/* 학년 트랙 선택 */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-200">
                    학년 트랙 선택
                  </label>
                  <span className="text-[11px] text-slate-400">
                    입장 후 상단에서 변경 가능
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(["elementary", "middle", "high"] as const).map((track) => {
                    const meta = GRADE_TRACK_META[track];
                    const active = gradeTrack === track;
                    return (
                      <button
                        key={track}
                        type="button"
                        onClick={() => setGradeTrack(track)}
                        className={`rounded-2xl border p-3.5 text-left transition-all ${
                          active
                            ? "border-blue-500 bg-blue-600/15 ring-1 ring-blue-400/50"
                            : "border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-extrabold text-white">
                            {meta.label}
                          </span>
                          <span className="rounded-md bg-blue-500/20 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-blue-300">
                            {Math.round(meta.baseInterestRate * 100)}%
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                          {meta.description}
                        </p>
                        <p className="mt-2 text-[11px] font-semibold tabular-nums text-emerald-300">
                          {formatWon(meta.startingCash)} ·{" "}
                          {meta.interestType === "simple" ? "단리" : "복리"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 입력 필드 */}
              {mode === "quick" ? (
                <div className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="mv-nickname"
                      className="mb-1.5 block text-xs font-bold text-slate-200"
                    >
                      캠퍼스 닉네임 <span className="text-blue-400">*</span>
                    </label>
                    <input
                      id="mv-nickname"
                      type="text"
                      required
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="예: 저축왕민수"
                      className="w-full rounded-xl border border-white/15 bg-[#060C18] px-4 py-3 text-sm font-medium text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mv-class-code"
                      className="mb-1.5 block text-xs font-bold text-slate-200"
                    >
                      수업 코드{" "}
                      <span className="font-normal text-slate-400">
                        (선택 · 미입력 시 자유 체험반 입장)
                      </span>
                    </label>
                    <input
                      id="mv-class-code"
                      type="text"
                      value={classCode}
                      onChange={(e) =>
                        setClassCode(e.target.value.toUpperCase())
                      }
                      placeholder="예: ABC123"
                      className="w-full rounded-xl border border-white/15 bg-[#060C18] px-4 py-3 font-mono text-sm uppercase tracking-wider text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="mv-account-class-code"
                      className="mb-1.5 block text-xs font-bold text-slate-200"
                    >
                      수업 코드 <span className="text-blue-400">*</span>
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
                      className="w-full rounded-xl border border-white/15 bg-[#060C18] px-4 py-2.5 font-mono text-sm uppercase text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="mv-login-id"
                        className="mb-1.5 block text-xs font-bold text-slate-200"
                      >
                        학생 아이디 <span className="text-blue-400">*</span>
                      </label>
                      <input
                        id="mv-login-id"
                        type="text"
                        autoComplete="username"
                        required
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#060C18] px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="mv-password"
                        className="mb-1.5 block text-xs font-bold text-slate-200"
                      >
                        비밀번호 <span className="text-blue-400">*</span>
                      </label>
                      <input
                        id="mv-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#060C18] px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {needsTurnstile && (
                <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-[#060C18]/90 px-4 py-3">
                  <div ref={turnstileContainerRef} />
                  {!turnstileToken && (
                    <p className="text-[11px] text-slate-400">
                      안전한 수업 환경 보호를 위해 보안 확인을 진행 중입니다.
                    </p>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2.5 text-sm font-medium text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (needsTurnstile && !turnstileToken)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3.5 text-base font-extrabold text-white shadow-xl shadow-blue-950/60 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50"
              >
                <span>
                  {loading ? "캠퍼스로 이동 중..." : "유스핀 캠퍼스 입장하기"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* 무료 아바타 스타일 스튜디오 (스크롤 무관 상시 미리보기) */}
      <AvatarWardrobeModal
        open={wardrobeOpen}
        nickname={nickname.trim() || "유스핀 학생"}
        initialColor={avatarColor}
        initialEquipped={equipped}
        onClose={() => setWardrobeOpen(false)}
        onApply={({ avatarColor: nextColor, equipped: nextEquipped }) => {
          setAvatarColor(nextColor);
          setEquipped(nextEquipped);
          setWardrobeOpen(false);
        }}
      />
    </main>
  );
}
