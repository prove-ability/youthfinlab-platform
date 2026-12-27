"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { COMPANY } from "@repo/brand";
import { loginWithAccount, quickJoinMetaverse } from "@/actions/auth";
import {
  createRandomFreeAvatarStyle,
  formatWon,
  GRADE_TRACK_META,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { ArrowRight, Check, Shuffle, SlidersHorizontal } from "lucide-react";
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

const COURSE_AUDIENCE: Record<GradeTrack, string> = {
  elementary: "기초 금융 수업 · 입문 워크숍",
  middle: "청소년 · 대학 · 일반 금융 교육",
  high: "심화 과정 · 기업 임직원 연수",
};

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
  const [avatarColor, setAvatarColor] = useState("#3182F6");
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
    <main className="min-h-dvh bg-[#F9FAFB] text-[#191F28]">
      {Boolean(TURNSTILE_SITE_KEY) && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={() => setTurnstileScriptReady(true)}
        />
      )}

      {/* 웅장한 토스 톤 풀블리드 히어로 섹션 */}
      <section className="relative bg-[#101318] pb-28 text-white sm:pb-32">
        {/* 미니멀 상단 네비게이션 */}
        <header className="border-b border-white/[0.08]">
          <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5 sm:px-8">
            <a
              href={COMPANY.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-baseline gap-2.5 text-white"
            >
              <span className="text-[20px] font-bold tracking-[-0.04em]">
                {COMPANY.wordmark}
              </span>
              <span className="text-[13px] font-medium text-[#8B95A1]">
                메타버스
              </span>
            </a>

            <div className="hidden items-center gap-6 text-[13px] font-medium text-[#8B95A1] sm:flex">
              <span>학교 교육</span>
              <span>기업 연수 · 워크숍</span>
              <span className="inline-flex items-center gap-1.5 text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3182F6]" />
                실시간 세션 운영 중
              </span>
            </div>
          </div>
        </header>

        {/* 압도적인 타이포그래피 중심 히어로 */}
        <div className="mx-auto max-w-[1120px] px-5 pt-14 pb-6 sm:px-8 sm:pt-20 sm:pb-8">
          <div className="max-w-3xl">
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#4E9AF8]">
              {COMPANY.wordmark} 게이미피케이션 금융 메타버스
            </p>
            <h1 className="mt-4 text-[34px] leading-[1.24] font-bold tracking-[-0.035em] text-white sm:text-[48px] lg:text-[54px]">
              금융의 모든 원리,
              <br />
              플레이로 완전히 내 것으로
            </h1>
            <p className="mt-5 max-w-2xl text-[16px] leading-[1.65] font-normal text-[#B0B8C1] sm:text-[18px]">
              학교 수업부터 기업 임직원 연수·팀 워크숍까지.
              2층 체육관 실시간 OX 퀴즈와 자산 시뮬레이션으로
              몰입감 있는 금융 의사결정을 경험하세요.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-[#8B95A1]">
              <span>2F 체육관 실시간 OX 아레나</span>
              <span aria-hidden="true" className="text-white/20">
                |
              </span>
              <span>단리 · 복리 자산 시뮬레이션</span>
              <span aria-hidden="true" className="text-white/20">
                |
              </span>
              <span>학교 · 기업 연수 맞춤 분석 리포트</span>
            </div>
          </div>
        </div>
      </section>

      {/* 히어로 하단에 겹쳐 올라오는 토스식 순백 워크스페이스 */}
      <section className="relative z-10 mx-auto -mt-20 max-w-[1120px] px-5 pb-20 sm:px-8">
        <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
          {/* 좌측 (5컬럼): 아바타 스튜디오 카드 + 활용 분야 안내 */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-[28px] border border-[#E5E8EB] bg-white p-6 shadow-[0_18px_50px_rgba(16,19,24,0.06)] sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#191F28]">
                    내 캐릭터
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#6B7684]">
                    모든 헤어·의상·액세서리를 무료로 설정할 수 있어요
                  </p>
                </div>
                <span className="rounded-full bg-[#E8F3FF] px-2.5 py-1 text-[11px] font-bold text-[#1B64DA]">
                  무료
                </span>
              </div>

              <div className="mt-5 flex flex-col items-center justify-center rounded-[22px] bg-[#F2F4F6] px-6 py-7">
                <AvatarPreview
                  color={avatarColor}
                  equipped={equipped}
                  size={164}
                />
                <p className="mt-3 text-[15px] font-bold tracking-[-0.01em] text-[#191F28]">
                  {nickname.trim() || "참여자"}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWardrobeOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#191F28] text-[13px] font-semibold text-white hover:bg-[#333D4B]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  스타일 꾸미기
                </button>
                <button
                  type="button"
                  onClick={handleRandomAvatar}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#F2F4F6] text-[13px] font-semibold text-[#333D4B] hover:bg-[#E5E8EB]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  랜덤 조합
                </button>
              </div>
            </div>

            {/* 교육·연수 활용 가이드 (군더더기 없는 토스식 리스트) */}
            <div className="rounded-[24px] border border-[#E5E8EB] bg-white p-6">
              <p className="text-[13px] font-semibold text-[#8B95A1]">
                {COMPANY.wordmark} 게이미피케이션 프로그램
              </p>
              <ul className="mt-4 divide-y divide-[#F2F4F6] text-[14px]">
                <li className="flex items-start justify-between gap-4 pb-3.5">
                  <span className="font-semibold text-[#191F28]">
                    기업 임직원 · 신입사원 연수
                  </span>
                  <span className="shrink-0 text-[13px] text-[#6B7684]">
                    팀 빌딩 · 재무 의사결정
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4 py-3.5">
                  <span className="font-semibold text-[#191F28]">
                    초·중·고 · 대학 금융 교육
                  </span>
                  <span className="shrink-0 text-[13px] text-[#6B7684]">
                    퀴즈 · 저축 · 소비 진단
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4 pt-3.5">
                  <span className="font-semibold text-[#191F28]">
                    실시간 강사 대시보드 연동
                  </span>
                  <span className="shrink-0 text-[13px] text-[#6B7684]">
                    현황판 · 리포트 자동 생성
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* 우측 (7컬럼): 토스식 입장 콘솔 */}
          <div className="rounded-[28px] border border-[#E5E8EB] bg-white p-6 shadow-[0_18px_50px_rgba(16,19,24,0.06)] sm:p-9 lg:col-span-7">
            {/* 토스 세그먼트 탭 */}
            <div className="grid grid-cols-2 rounded-2xl bg-[#F2F4F6] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("quick");
                  setError(null);
                }}
                className={`h-11 rounded-xl text-[14px] font-semibold transition-all ${
                  mode === "quick"
                    ? "bg-white text-[#191F28] shadow-[0_2px_8px_rgba(16,19,24,0.08)]"
                    : "text-[#6B7684] hover:text-[#191F28]"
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
                className={`h-11 rounded-xl text-[14px] font-semibold transition-all ${
                  mode === "account"
                    ? "bg-white text-[#191F28] shadow-[0_2px_8px_rgba(16,19,24,0.08)]"
                    : "text-[#6B7684] hover:text-[#191F28]"
                }`}
              >
                참여자 계정 로그인
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-7 space-y-6">
              {/* 1. 게이미피케이션 난이도·코스 선택 */}
              <div>
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="text-[15px] font-bold tracking-[-0.01em] text-[#191F28]">
                    참여 코스 선택
                  </span>
                  <span className="text-[12px] text-[#8B95A1]">
                    입장 후에도 언제든 변경할 수 있어요
                  </span>
                </div>

                <div className="space-y-2.5">
                  {(["elementary", "middle", "high"] as const).map((track) => {
                    const meta = GRADE_TRACK_META[track];
                    const active = gradeTrack === track;
                    return (
                      <button
                        key={track}
                        type="button"
                        onClick={() => setGradeTrack(track)}
                        className={`flex w-full items-start justify-between gap-4 rounded-2xl border p-4 text-left transition-all ${
                          active
                            ? "border-[#3182F6] bg-[#E8F3FF]/50"
                            : "border-[#E5E8EB] bg-white hover:border-[#D1D6DB] hover:bg-[#F9FAFB]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[15px] font-bold text-[#191F28]">
                              {meta.label}
                            </span>
                            <span className="text-[12px] font-medium text-[#6B7684]">
                              {COURSE_AUDIENCE[track]}
                            </span>
                          </div>
                          <p className="mt-1 text-[13px] leading-snug text-[#4E5968]">
                            {meta.description}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <div className="text-right tabular-nums">
                            <p className="text-[13px] font-bold text-[#191F28]">
                              시드 {formatWon(meta.startingCash)}
                            </p>
                            <p className="text-[12px] font-semibold text-[#3182F6]">
                              {meta.interestType === "simple" ? "단리" : "복리"}{" "}
                              {Math.round(meta.baseInterestRate * 100)}%
                            </p>
                          </div>
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                              active
                                ? "border-[#3182F6] bg-[#3182F6] text-white"
                                : "border-[#D1D6DB] bg-white text-transparent"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 참여자 정보 입력 */}
              {mode === "quick" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="mv-nickname"
                      className="mb-1.5 block text-[13px] font-semibold text-[#333D4B]"
                    >
                      닉네임 <span className="text-[#3182F6]">*</span>
                    </label>
                    <input
                      id="mv-nickname"
                      type="text"
                      required
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="이름 또는 닉네임 입력"
                      className="h-12 w-full rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] px-4 text-[15px] font-medium text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#3182F6] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mv-class-code"
                      className="mb-1.5 block text-[13px] font-semibold text-[#333D4B]"
                    >
                      세션 코드{" "}
                      <span className="font-normal text-[#8B95A1]">(선택)</span>
                    </label>
                    <input
                      id="mv-class-code"
                      type="text"
                      value={classCode}
                      onChange={(e) =>
                        setClassCode(e.target.value.toUpperCase())
                      }
                      placeholder="미입력 시 자유 체험 입장"
                      className="h-12 w-full rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] px-4 font-mono text-[15px] uppercase tracking-wider text-[#191F28] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#8B95A1] focus:border-[#3182F6] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="mv-account-class-code"
                      className="mb-1.5 block text-[13px] font-semibold text-[#333D4B]"
                    >
                      세션 코드 <span className="text-[#3182F6]">*</span>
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
                      className="h-12 w-full rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] px-4 font-mono text-[15px] uppercase text-[#191F28] placeholder:font-sans placeholder:text-[#8B95A1] focus:border-[#3182F6] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="mv-login-id"
                        className="mb-1.5 block text-[13px] font-semibold text-[#333D4B]"
                      >
                        아이디 <span className="text-[#3182F6]">*</span>
                      </label>
                      <input
                        id="mv-login-id"
                        type="text"
                        autoComplete="username"
                        required
                        value={loginId}
                        onChange={(e) => setLoginId(e.target.value)}
                        className="h-12 w-full rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] px-4 text-[15px] text-[#191F28] focus:border-[#3182F6] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="mv-password"
                        className="mb-1.5 block text-[13px] font-semibold text-[#333D4B]"
                      >
                        비밀번호 <span className="text-[#3182F6]">*</span>
                      </label>
                      <input
                        id="mv-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-12 w-full rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] px-4 text-[15px] text-[#191F28] focus:border-[#3182F6] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {needsTurnstile && (
                <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#E5E8EB] bg-[#F9FAFB] px-4 py-3">
                  <div ref={turnstileContainerRef} />
                  {!turnstileToken && (
                    <p className="text-[12px] text-[#6B7684]">
                      안전한 접속을 위해 보안 확인을 진행하고 있어요.
                    </p>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-2xl bg-[#FFF0F1] px-4 py-3 text-[13px] font-medium text-[#E11D48]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (needsTurnstile && !turnstileToken)}
                className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#3182F6] text-[16px] font-bold text-white hover:bg-[#1B64DA] disabled:opacity-45"
              >
                <span>
                  {loading ? "입장하고 있어요..." : "유스핀 타운 시작하기"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 무료 아바타 스타일 스튜디오 (스크롤 무관 상시 미리보기) */}
      <AvatarWardrobeModal
        open={wardrobeOpen}
        nickname={nickname.trim() || "참여자"}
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
