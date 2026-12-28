"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestCampusFullscreen } from "@/lib/campus-screen";
import Script from "next/script";
import { COMPANY } from "@repo/brand";
import { loginWithAccount, quickJoinMetaverse } from "@/actions/auth";
import {
  createRandomFreeAvatarStyle,
  DEFAULT_AVATAR_CHARACTER_ID,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  ShieldCheck,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
} from "lucide-react";
import { Avatar3DViewer } from "@/components/metaverse/Avatar3DViewer";
import { CampusBlobCanvas } from "@/components/metaverse/CampusBlobCanvas";
import { AvatarWardrobeModal } from "@/components/modals/AvatarWardrobeModal";
import { CoursePicker } from "@/components/CoursePicker";

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      size: "normal" | "compact";
      appearance: "interaction-only";
      callback: (token: string) => void;
      "before-interactive-callback": () => void;
      "timeout-callback": () => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => TurnstileWidgetId;
  remove: (widgetId: TurnstileWidgetId) => void;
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
  const [avatarColor, setAvatarColor] = useState("#1C8254");
  const [equipped, setEquipped] = useState<EquippedCosmetics>({
    character: DEFAULT_AVATAR_CHARACTER_ID,
    pet: "pet-sprout",
  });
  const displayNickname = mode === "quick" ? nickname.trim() : "";
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileScriptReady, setTurnstileScriptReady] = useState(false);
  const [entering, startEntering] = useTransition();
  const [verification, setVerification] = useState<"checking" | "interactive" | "error">("checking");
  const [challengeRevision, setChallengeRevision] = useState(0);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const needsTurnstile = Boolean(TURNSTILE_SITE_KEY) && mode === "quick";
  // Only load the cross-origin challenge for a guest preparing to join.
  // Editing a non-empty nickname must not reset a pending or completed check.
  const verifyGuest = needsTurnstile && displayNickname.length > 0;

  useEffect(() => {
    if (!verifyGuest || !turnstileScriptReady || entering) return;
    const container = turnstileContainerRef.current;
    const api = window.turnstile;
    if (!container || turnstileWidgetIdRef.current !== null) return;
    if (!api?.render) {
      setTurnstileScriptReady(false);
      setVerification("error");
      return;
    }

    // Turnstile sizes are in CSS pixels. Never scale or clip its cross-origin frame.
    const compact = container.clientWidth < 300;
    const pixelRatio = window.devicePixelRatio;
    let scaleTimer: number | undefined;
    let active = true;
    let verified = false;
    let replacing = false;
    const fit = () => {
      // A display change can leave an embedded challenge at the old scale
      // without changing its CSS width. Never discard a valid token.
      if (!active || verified || replacing || !container.clientWidth) return;
      if ((!compact && container.clientWidth < 300) || window.devicePixelRatio !== pixelRatio) {
        replacing = true;
        setChallengeRevision((n) => n + 1);
      }
    };
    const clear = (state: "checking" | "error") => {
      if (!active) return;
      window.clearInterval(scaleTimer);
      verified = false;
      setTurnstileToken("");
      setVerification(state);
      fit();
    };
    setVerification("checking");
    const options: Parameters<TurnstileApi["render"]>[1] = {
      sitekey: TURNSTILE_SITE_KEY,
      action: TURNSTILE_ACTION,
      theme: "light",
      size: compact ? "compact" : "normal",
      appearance: "interaction-only",
      callback: (token: string) => {
        if (!active) return;
        window.clearInterval(scaleTimer);
        verified = true;
        setTurnstileToken(token);
      },
      "before-interactive-callback": () => {
        if (!active) return;
        setVerification("interactive");
        fit();
        // A change in DPR alone may fire neither a resize nor a media query
        // event. Watch only while a person can see an unfinished challenge.
        window.clearInterval(scaleTimer);
        scaleTimer = window.setInterval(() => {
          if (!document.hidden && window.devicePixelRatio !== pixelRatio) fit();
        }, 1000);
      },
      "expired-callback": () => clear("checking"),
      "timeout-callback": () => clear("checking"),
      "error-callback": () => clear("error"),
    };
    try {
      turnstileWidgetIdRef.current = api.render(container, options);
    } catch {
      active = false;
      window.clearInterval(scaleTimer);
      setVerification("error");
      return;
    }
    const observer = new ResizeObserver(fit);
    observer.observe(container);

    return () => {
      active = false;
      observer.disconnect();
      window.clearInterval(scaleTimer);
      if (turnstileWidgetIdRef.current !== null) {
        api.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
        setTurnstileToken("");
      }
    };
  }, [verifyGuest, turnstileScriptReady, challengeRevision, entering]);

  const handleRandomAvatar = () => {
    const next = createRandomFreeAvatarStyle();
    setAvatarColor(next.avatarColor);
    setEquipped(next.equipped);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "quick" && !displayNickname) {
      setError("닉네임을 입력해 주세요.");
      return;
    }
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

      requestCampusFullscreen();
      startEntering(() => {
        router.push("/town");
        router.refresh();
      });
    } catch {
      setError("입장 처리 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
      if (turnstileWidgetIdRef.current !== null) {
        setTurnstileToken("");
        setChallengeRevision((n) => n + 1);
      }
    }
  };

  return (
    <main className="min-h-dvh bg-white text-[#1A1D23]">
      {verifyGuest && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => setTurnstileScriptReady(true)}
          onError={() => setVerification("error")}
        />
      )}

      {/* www.youthfinlab.com과 동일한 스티키 화이트 헤더 */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1140px] items-center justify-between px-3 sm:px-6">
          <a
            href={COMPANY.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="youthfinlab 유스핀랩 홈"
            className="flex items-center gap-2.5 text-[#1A1D23]"
          >
            <span
              className="text-[19px] font-bold"
              style={{ fontFamily: "RixYeoljeongdo_Regular" }}
            >
              {COMPANY.wordmark}
            </span>
            <span className="hidden h-3.5 w-px bg-[#D1D5DB] min-[360px]:block" aria-hidden="true" />
            <span className="hidden text-[13px] font-semibold text-[#4B5563] min-[360px]:block">
              핀플레이
            </span>
          </a>

          <nav className="flex items-center gap-5 text-[14px] font-medium text-[#4B5563]">
            <a
              href={COMPANY.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 hover:text-[#1A1D23] sm:inline-flex"
            >
              <span>홈페이지</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href={`${COMPANY.url}/education-inquiry`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-md bg-[#1C8254] px-3 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-[#156A45] sm:px-4"
            >
              교육·연수 문의
            </a>
          </nav>
        </div>
      </header>

      {/* www.youthfinlab.com 히어로 DNA: surface-sunken(#EAECF0) + 3D 민트 블롭 + 대담한 여백 */}
      <section className="relative isolate overflow-hidden bg-[#EAECF0] py-6 sm:py-10 lg:py-24">
        <CampusBlobCanvas className="pointer-events-none absolute inset-0 -z-10 opacity-90" />

        <div className="mx-auto max-w-[1140px] px-6 text-center">
          <p className="text-[14px] font-semibold tracking-[0.06em] text-[#1C8254]">
            인터랙티브 금융 플레이그라운드
          </p>
          <h1 className="mt-2 text-[clamp(24px,7.7vw,34px)]/[1.32] font-bold tracking-[-0.03em] text-[#1A1D23] sm:mt-4 sm:text-[48px]/[1.28] lg:text-[56px]/[1.24]">
            함께 플레이하며 익히는
            <br />
            가장 생생한 금융의 시작
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[14px]/[1.6] break-keep text-[#4B5563] sm:mt-5 sm:text-[18px]/[1.8]">
            <span className="hidden sm:inline">학교 금융 수업부터 기업 임직원 연수·워크숍까지,</span>
            <br className="hidden sm:inline" />
            3D 캐릭터와 함께 퀴즈와 자산 운용을 직접 결정해 보세요.
          </p>
        </div>
      </section>

      {/* 메인 입장 섹션: www.youthfinlab.com의 깨끗한 화이트 에디토리얼 톤 */}
      <section className="mx-auto max-w-[1140px] px-3 py-5 sm:px-6 sm:py-10 lg:py-16">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-10">
          {/* 좌측 (5컬럼): 실시간 3D 매트 클레이 캐릭터 스테이지 */}
          <div className="contents lg:col-span-5 lg:block lg:space-y-6">
            <div className="min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-3 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#1A1D23]">
                    내 3D 캐릭터
                  </h2>
                  <p className="mt-1 text-[13px] text-[#6B7280]">
                    얼굴형과 눈 모양부터 머리와 의상까지 직접 꾸며 보세요.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F3FBF7] px-2.5 py-1 text-[12px] font-semibold text-[#156A45]">
                  전부 무료
                </span>
              </div>

              {/* 인터랙티브 3D 리깅 캐릭터 뷰어 */}
              <div className="relative mt-5 flex flex-col items-center justify-center rounded-2xl bg-[radial-gradient(ellipse_at_50%_58%,#fffef0_0%,#e4f7ed_55%,#ceeee2_100%)] px-3 pt-1 pb-4">
                <Avatar3DViewer
                  color={avatarColor}
                  equipped={equipped}
                  paused={wardrobeOpen}
                  size={284}
                />
                <div className="mt-1 flex max-w-full flex-wrap items-center justify-center gap-2">
                  {displayNickname && (
                    <span className="break-all text-[15px] font-bold text-[#1A1D23]">
                      {displayNickname}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7280]">
                    <RotateCw className="h-3 w-3" aria-hidden="true" />
                    드래그 회전 · 클릭 인사
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWardrobeOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#1C8254] text-[13px] font-semibold text-white hover:bg-[#156A45]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  스타일 꾸미기
                </button>
                <button
                  type="button"
                  onClick={handleRandomAvatar}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white text-[13px] font-semibold text-[#1A1D23] hover:border-[#1C8254]/40 hover:bg-[#F3FBF7]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  랜덤 조합
                </button>
              </div>
            </div>

            {/* www.youthfinlab.com 에디토리얼 헤어라인 스타일 프로그램 안내 */}
            <div className="order-last border-t border-[#E5E7EB] pt-6 lg:order-none">
              <p className="text-[13px] font-semibold text-[#1C8254]">
                {COMPANY.wordmark} 핀플레이 프로그램
              </p>
              <ul className="mt-4 divide-y divide-[#E5E7EB] text-[14px]">
                <li className="flex items-baseline justify-between gap-4 py-3.5">
                  <span className="font-semibold text-[#1A1D23]">
                    기업 임직원 · 신입사원 연수
                  </span>
                  <span className="shrink-0 text-[13px] text-[#6B7280]">
                    팀 빌딩 · 재무 의사결정
                  </span>
                </li>
                <li className="flex items-baseline justify-between gap-4 py-3.5">
                  <span className="font-semibold text-[#1A1D23]">
                    초·중·고 · 대학 금융 교육
                  </span>
                  <span className="shrink-0 text-[13px] text-[#6B7280]">
                    OX 퀴즈 · 저축 · 소비 진단
                  </span>
                </li>
                <li className="flex items-baseline justify-between gap-4 py-3.5">
                  <span className="font-semibold text-[#1A1D23]">
                    실시간 현황판 · 분석 리포트
                  </span>
                  <span className="shrink-0 text-[13px] text-[#6B7280]">
                    결과 카드 · 엑셀 CSV 연동
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* 우측 (7컬럼): 입장 콘솔 */}
          <div className="min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-3 min-[440px]:p-6 sm:p-8 lg:col-span-7">
            {/* 세그먼트 탭 */}
            <div className="grid grid-cols-2 rounded-xl bg-[#F3F4F6] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("quick");
                  setError(null);
                }}
                className={`h-11 rounded-lg text-[14px] font-semibold transition-all ${
                  mode === "quick"
                    ? "bg-white text-[#1A1D23] shadow-xs"
                    : "text-[#6B7280] hover:text-[#1A1D23]"
                }`}
              >
                바로 입장하기
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("account");
                  setError(null);
                }}
                className={`h-11 rounded-lg text-[14px] font-semibold transition-all ${
                  mode === "account"
                    ? "bg-white text-[#1A1D23] shadow-xs"
                    : "text-[#6B7280] hover:text-[#1A1D23]"
                }`}
              >
                참여자 계정 로그인
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5 sm:mt-7 sm:space-y-6">
              <CoursePicker
                value={gradeTrack}
                onChange={setGradeTrack}
                accountLogin={mode === "account"}
              />

              {/* 2. 참여자 정보 입력 */}
              {mode === "quick" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="mv-nickname"
                      className="mb-1.5 block text-[13px] font-semibold text-[#374151]"
                    >
                      닉네임 <span className="text-[#1C8254]">*</span>
                    </label>
                    <input
                      id="mv-nickname"
                      type="text"
                      autoComplete="nickname"
                      required
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="이름 또는 닉네임 입력"
                      className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 text-base sm:text-[15px] font-medium text-[#1A1D23] placeholder:text-[#9CA3AF] focus:border-[#1C8254] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mv-class-code"
                      className="mb-1.5 block text-[13px] font-semibold text-[#374151]"
                    >
                      세션 코드{" "}
                      <span className="font-normal text-[#6B7280]">(선택)</span>
                    </label>
                    <input
                      id="mv-class-code"
                      type="text"
                      value={classCode}
                      onChange={(e) =>
                        setClassCode(e.target.value.toUpperCase())
                      }
                      placeholder="미입력 시 자유 체험 입장"
                      className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 font-mono text-base sm:text-[15px] uppercase tracking-wider text-[#1A1D23] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#9CA3AF] focus:border-[#1C8254] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-[13px] leading-relaxed text-[#4B5563]">
                    기존 캐릭터가 있으면 저장된 모습으로 입장해요. 입장 후 옷장에서 바꿀 수 있어요.
                  </p>
                  <div>
                    <label
                      htmlFor="mv-account-class-code"
                      className="mb-1.5 block text-[13px] font-semibold text-[#374151]"
                    >
                      세션 코드 <span className="text-[#1C8254]">*</span>
                    </label>
                    <input
                      id="mv-account-class-code"
                      type="text"
                      required
                      value={classCode}
                      onChange={(e) =>
                        setClassCode(e.target.value.toUpperCase())
                      }
                      placeholder="안내받은 6자리 코드 입력"
                      className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 font-mono text-base sm:text-[15px] uppercase text-[#1A1D23] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#1C8254] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="mv-login-id"
                        className="mb-1.5 block text-[13px] font-semibold text-[#374151]"
                      >
                        아이디 <span className="text-[#1C8254]">*</span>
                      </label>
                      <input
                        id="mv-login-id"
                        type="text"
                        autoComplete="username"
                        required
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 text-base sm:text-[15px] text-[#1A1D23] focus:border-[#1C8254] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="mv-password"
                        className="mb-1.5 block text-[13px] font-semibold text-[#374151]"
                      >
                        비밀번호 <span className="text-[#1C8254]">*</span>
                      </label>
                      <input
                        id="mv-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-12 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 text-base sm:text-[15px] text-[#1A1D23] focus:border-[#1C8254] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {needsTurnstile && (
                <div className="fp-verification flex w-full min-w-0 flex-col items-center rounded-xl bg-[#F9FAFB] py-3 ring-1 ring-inset ring-[#E5E7EB]">
                  <div ref={turnstileContainerRef} className="grid w-full justify-items-center leading-none" />
                  <p role="status" className="flex items-center gap-1.5 px-3 text-center text-[13px] leading-5 text-[#4B5563]">
                    {!verifyGuest ? (
                      <><ShieldCheck aria-hidden="true" className="size-4 shrink-0" />닉네임을 입력하면 보안 확인이 시작됩니다.</>
                    ) : turnstileToken ? (
                      <><CircleCheck aria-hidden="true" className="size-4 text-[#156A45]" />보안 확인 완료</>
                    ) : verification === "error" ? (
                      "보안 확인에 연결하지 못했습니다."
                    ) : verification === "interactive" ? (
                      <span className="mt-2">위의 보안 확인을 완료해 주세요.</span>
                    ) : (
                      <><ShieldCheck aria-hidden="true" className="size-4 shrink-0" />보안 확인 중입니다.</>
                    )}
                  </p>
                  {verifyGuest && !turnstileToken && verification === "error" && (
                    <button
                      type="button"
                      className="min-h-11 px-4 text-sm font-semibold text-[#156A45] underline"
                      onClick={() => turnstileScriptReady ? setChallengeRevision((n) => n + 1) : window.location.reload()}
                    >
                      {turnstileScriptReady ? "다시 확인하기" : "페이지 새로고침"}
                    </button>
                  )}
                </div>
              )}

              {error && (
                <div role="alert" className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#DC2626]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || entering || (needsTurnstile && (!verifyGuest || !turnstileToken))}
                className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1C8254] text-[16px] font-semibold text-white shadow-sm hover:bg-[#156A45] disabled:opacity-45"
              >
                <span>
                  {loading || entering ? "입장하고 있어요..." : "핀플레이 시작하기"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 무료 3D 아바타 스타일 스튜디오 (스크롤 무관 상시 3D 미리보기) */}
      <AvatarWardrobeModal
        open={wardrobeOpen}
        nickname={displayNickname}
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
