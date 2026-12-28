"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, useRouter } from "next/navigation";
import { requestCampusFullscreen } from "@/lib/campus-screen";
import { saveEntryDraft, takeEntryDraft } from "@/lib/entry-recovery";
import { COMPANY } from "@repo/brand";
import { loginWithAccount, quickJoinMetaverse, previewFinplayClass, type ClassPreview } from "@/actions/auth";
import { createQRGuestSession } from "@/actions/qr-auth";
import {
  AUDIENCE_META,
  FINPLAY_TOPICS,
  GRADE_TRACK_META,
  programTitle,
  topicSubtitle,
  type FinplayAudience,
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
import { CoursePicker, type TopicChoice } from "@/components/CoursePicker";

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      language?: string;
      size: "normal" | "compact";
      appearance: "interaction-only";
      retry: "never";
      "response-field": false;
      callback: (token: string) => void;
      "before-interactive-callback": () => void;
      "after-interactive-callback": () => void;
      "unsupported-callback": () => void;
      "timeout-callback": () => void;
      "expired-callback"?: () => void;
      "error-callback": (code: string) => boolean;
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
const VERIFICATION_WAIT_MS = 12_000;

// A script removed mid-download can still execute. Share the in-flight load
// across nickname edits, mode changes and retries, but never share a token.
let pendingTurnstile: Promise<void> | undefined;
function loadTurnstile() {
  if (window.turnstile?.render) return Promise.resolve();
  if (pendingTurnstile) return pendingTurnstile;
  pendingTurnstile = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    const finish = () => {
      window.clearTimeout(deadline);
      script.onload = script.onerror = null;
      if (window.turnstile?.render) {
        resolve();
      } else {
        script.remove();
        reject(new Error("Turnstile unavailable"));
      }
    };
    // A stalled request must release the loader before the guest retries.
    const deadline = window.setTimeout(finish, VERIFICATION_WAIT_MS);
    script.onload = script.onerror = finish;
    document.head.appendChild(script);
  }).finally(() => { pendingTurnstile = undefined; });
  return pendingTurnstile;
}

function verificationProblem(code: string) {
  switch (code) {
    case "110600":
    case "110620":
      return "확인 시간이 지났습니다. 확인란을 다시 불러와 주세요.";
    case "200100":
      return "기기의 날짜와 시간이 맞는지 확인한 후 다시 시도해 주세요.";
    case "200500":
      return "보안 확인란을 열 수 없습니다. 네트워크 연결과 브라우저의 차단 설정을 확인해 주세요.";
    case "110100":
    case "110110":
    case "110200":
      return "보안 확인 설정에 문제가 있습니다. 운영자에게 문의해 주세요.";
    default:
      return "보안 확인에 실패했습니다. 확인란을 다시 불러와 주세요.";
  }
}

// Course suggestions only affect the initial outfit.
const adultStyle: EquippedCosmetics = { character: "char-female-f" };
const schoolStyle: EquippedCosmetics = {
  character: DEFAULT_AVATAR_CHARACTER_ID,
  pet: "pet-sprout",
};

export function EntryClient({
  initialClassCode,
  initialGrade,
  initialClass = null,
  qr,
}: {
  initialClassCode: string;
  initialGrade?: GradeTrack;
  initialClass?: ClassPreview | null;
  qr?: { classId: string; token: string };
}) {
  const router = useRouter();
  const [inClass, setInClass] = useState(Boolean(qr || initialClassCode));
  const [preview, setPreview] = useState(initialClass);
  const course = inClass ? preview : null;
  const checkingCode = inClass && !course;
  const mode = course?.loginMethod === "account" ? "account" : "quick";
  const [audience, setAudience] = useState<FinplayAudience>(
    initialGrade === "elementary" ? "elementary" : initialGrade ? "teen" : "adult",
  );
  const [topic, setTopic] = useState<TopicChoice>(
    initialGrade === "elementary" ? "spend" : initialGrade === "middle" ? "save" : initialGrade === "high" ? "protect" : "all",
  );
  const [nickname, setNickname] = useState("");
  const [classCode, setClassCode] = useState(initialClassCode);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [legacyGrade, setLegacyGrade] = useState<GradeTrack>(initialGrade ?? "elementary");
  const program = course?.program;
  const gradeTrack = course && !program ? legacyGrade : AUDIENCE_META[program?.audience ?? audience].gradeTrack;
  const [avatarColor, setAvatarColor] = useState("#1C8254");
  const [customStyle, setEquipped] = useState<EquippedCosmetics | null>(null);
  const adult = (course ? program?.audience : audience) === "adult";
  const equipped = customStyle ?? (adult ? adultStyle : schoolStyle);
  const displayNickname = !checkingCode && mode === "quick" ? nickname.trim() : "";
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | { reload: string } | null>(initialClassCode && !initialClass ? "진행 중인 수업을 찾을 수 없습니다. 코드를 확인해 주세요." : null);
  const [restored, setRestored] = useState(false);
  const recoveryScope = qr ? "qr:" + qr.classId : "home:" + (initialGrade ?? "") + ":" + initialClassCode;
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileScriptReady, setTurnstileScriptReady] = useState(false);
  const [entering, startEntering] = useTransition();
  const [verification, setVerification] = useState<"checking" | "interactive" | "slow" | "error">("checking");
  const [verificationError, setVerificationError] = useState("");
  const [challengeRevision, setChallengeRevision] = useState(0);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const needsTurnstile = Boolean(TURNSTILE_SITE_KEY) && !qr && !checkingCode && mode === "quick";
  // Only load the cross-origin challenge for a guest preparing to join.
  // Editing a non-empty nickname must not reset a pending or completed check.
  const verifyGuest = needsTurnstile && displayNickname.length > 0;

  // Server-rendered buttons can be visible on a slow connection before
  // hydration. Enable them as soon as React can handle the first tap.
  useEffect(() => {
    const draft = takeEntryDraft(recoveryScope);
    if (draft) {
      setInClass(Boolean(qr) || draft.inClass);
      setClassCode(draft.classCode);
      // Only trust the class details from this page's server render.
      if (!qr && draft.classCode !== initialClassCode) setPreview(null);
      setNickname(draft.nickname);
      setLegacyGrade(draft.legacyGrade);
      setAudience(draft.audience);
      setTopic(draft.topic);
      setAvatarColor(draft.avatarColor);
      setEquipped(draft.customStyle);
      setError(null);
      setRestored(true);
    }
    setInteractive(true);
  }, [recoveryScope, initialClassCode, qr]);

  function reloadEntry(manual: boolean) {
    const saved = saveEntryDraft(recoveryScope, {
      inClass, classCode: inClass ? classCode : "", nickname: mode === "quick" ? nickname : "",
      audience, topic, legacyGrade, avatarColor, customStyle,
    });
    if (!saved && !manual) return false;
    window.location.reload();
    return true;
  }

  function handleRequestError(cause: unknown) {
    // Only a missing Server Action proves this request never ran. Load the
    // new document and let the user submit again after fresh verification.
    if (unstable_isUnrecognizedActionError(cause)) {
      if (reloadEntry(false)) return true;
      setError({ reload: "핀플레이가 업데이트됐습니다. 이 브라우저에서는 입력을 저장할 수 없어 새로 불러오면 다시 입력해야 합니다." });
    } else {
      setError({ reload: checkingCode
        ? "수업 정보를 받지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요."
        : "입장 결과를 확인하지 못했습니다. 연결을 확인한 뒤 입장 화면을 다시 불러와 주세요." });
    }
    return false;
  }

  useEffect(() => {
    if (!verifyGuest) {
      setVerification("checking");
      setVerificationError("");
    }
  }, [verifyGuest]);

  // Give the challenge its own time to finish after the script has loaded.
  useEffect(() => {
    if (!verifyGuest || !turnstileScriptReady || turnstileToken || verification !== "checking" || entering) return;
    const timeout = window.setTimeout(() => setVerification("slow"), VERIFICATION_WAIT_MS);
    return () => window.clearTimeout(timeout);
  }, [verifyGuest, turnstileScriptReady, turnstileToken, verification, challengeRevision, entering]);

  useEffect(() => {
    if (!verifyGuest || turnstileScriptReady) return;
    let active = true;
    loadTurnstile().then(
      () => { if (active) setTurnstileScriptReady(true); },
      () => { if (active) setVerification("error"); },
    );
    return () => { active = false; };
  }, [verifyGuest, turnstileScriptReady, challengeRevision]);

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
    const clear = (message?: string) => {
      if (!active || replacing) return;
      window.clearInterval(scaleTimer);
      verified = false;
      setTurnstileToken("");
      setVerificationError(message ?? "");
      setVerification(message ? "error" : "checking");
      if (message) active = false;
      else fit();
    };
    setVerification("checking");
    setVerificationError("");
    const options: Parameters<TurnstileApi["render"]>[1] = {
      sitekey: TURNSTILE_SITE_KEY,
      action: TURNSTILE_ACTION,
      theme: "light",
      language: "ko",
      size: compact ? "compact" : "normal",
      appearance: "interaction-only",
      // The server action receives the token from callback, not a hidden field.
      "response-field": false,
      // The retry control below owns recovery. Don't race Turnstile's timer.
      retry: "never",
      callback: (token: string) => {
        if (!active || replacing || verified) return;
        window.clearInterval(scaleTimer);
        verified = true;
        setTurnstileToken(token);
      },
      "before-interactive-callback": () => {
        if (!active || replacing || verified) return;
        setVerification("interactive");
        fit();
        // A change in DPR alone may fire neither a resize nor a media query
        // event. Watch only while a person can see an unfinished challenge.
        window.clearInterval(scaleTimer);
        scaleTimer = window.setInterval(() => {
          if (!document.hidden && window.devicePixelRatio !== pixelRatio) fit();
        }, 1000);
      },
      "after-interactive-callback": () => {
        if (!active || replacing) return;
        window.clearInterval(scaleTimer);
        setVerification((state) => state === "interactive" ? "checking" : state);
      },
      "unsupported-callback": () => clear("이 브라우저에서는 보안 확인을 진행할 수 없습니다. 최신 버전으로 업데이트하거나 다른 브라우저로 열어 주세요."),
      "expired-callback": () => clear(),
      "timeout-callback": () => clear(),
      "error-callback": (code) => {
        clear(verificationProblem(code));
        // Turnstile treats a falsy result as an unhandled widget error.
        return true;
      },
    };
    try {
      turnstileWidgetIdRef.current = api.render(container, options);
    } catch {
      active = false;
      window.clearInterval(scaleTimer);
      setVerification("error");
      return;
    }
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    if (observer) observer.observe(container);
    else window.addEventListener("resize", fit);

    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener("resize", fit);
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
    if (!interactive || loading || entering) return;
    setRestored(false);
    let reloading = false;
    if (checkingCode) {
      setLoading(true);
      setError(null);
      try {
        const result = await previewFinplayClass(classCode);
        if (result) setPreview(result);
        else setError("진행 중인 수업을 찾을 수 없습니다. 강사가 안내한 코드를 확인해 주세요.");
      } catch (cause) {
        reloading = handleRequestError(cause);
      } finally {
        if (!reloading) setLoading(false);
      }
      return;
    }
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
    let joined = false;
    try {
      const res = qr
        ? await createQRGuestSession(qr.classId, qr.token, nickname, gradeTrack, avatarColor, equipped)
        : mode === "quick"
          ? await quickJoinMetaverse({
              nickname,
              gradeTrack,
              classCode: course?.code ?? "",
              selection: course ? undefined : { audience, topics: topic === "all" ? [...FINPLAY_TOPICS] : [topic] },
              avatarColor,
              equipped,
              turnstileToken: needsTurnstile ? turnstileToken : undefined,
            })
          : await loginWithAccount({
              loginId,
              password,
              classCode: course!.code,
              gradeTrack,
              avatarColor,
              equipped,
            });

      if (!res.success) {
        setError(res.error ?? "입장 정보를 확인해 주세요.");
        return;
      }

      joined = true;
      requestCampusFullscreen();
      startEntering(() => {
        router.push("/town");
      });
    } catch (cause) {
      reloading = handleRequestError(cause);
    } finally {
      if (!reloading) setLoading(false);
      if (!joined && !reloading && turnstileWidgetIdRef.current !== null) {
        setTurnstileToken("");
        setChallengeRevision((n) => n + 1);
      }
    }
  };

  return (
    <main className="min-h-dvh bg-white text-[#1A1D23]">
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
      <section className="relative isolate overflow-hidden bg-[#EAECF0] py-6 sm:py-10 lg:py-14">
        <CampusBlobCanvas paused={wardrobeOpen} className="pointer-events-none absolute inset-0 -z-10 opacity-90" />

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
            기업 임직원 연수부터 학교 금융교육까지,
            <br />
            가상 경제활동을 통해 금융 의사결정의 결과를 직접 경험하세요.
          </p>
        </div>
      </section>

      {/* 메인 입장 섹션: www.youthfinlab.com의 깨끗한 화이트 에디토리얼 톤 */}
      <section className="mx-auto max-w-[1140px] px-3 py-5 sm:px-6 sm:py-9 lg:py-10">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-0">
          <div className={`min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-3 min-[440px]:p-6 sm:p-8 lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:rounded-b-none lg:border-b-0 lg:pb-0 ${checkingCode ? "max-lg:rounded-b-none max-lg:border-b-0 max-lg:pb-0" : ""}`}>
            {!qr && (
              <div role="group" aria-label="참여 방식" className="grid grid-cols-2 rounded-xl bg-[#EFF3F6] p-1">
                {[true, false].map((joinClass) => (
                  <button
                    key={String(joinClass)}
                    type="button"
                    disabled={loading || entering}
                    aria-pressed={inClass === joinClass}
                    onClick={() => {
                      setInClass(joinClass);
                      setRestored(false);
                      setError(null);
                      setPassword("");
                    }}
                    className={`min-h-11 rounded-lg text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#115437] ${inClass === joinClass ? "bg-white text-[#122F46] shadow-sm" : "text-[#526272] hover:text-[#1a3044]"}`}
                  >
                    {joinClass ? "수업 참여" : "자유 체험"}
                  </button>
                ))}
              </div>
            )}

            <div className={`space-y-5 sm:space-y-6 ${qr ? "" : "mt-6"}`}>
              {!inClass && (
                <CoursePicker audience={audience} topic={topic} onAudience={setAudience} onTopic={setTopic} />
              )}
              {checkingCode && (
                <div>
                  <label htmlFor="mv-class-code" className="block text-[18px] font-bold text-[#152b40]">수업 코드</label>
                  <p id="fp-code-hint" className="mt-1.5 text-sm leading-relaxed text-[#536577]">
                    강사가 안내한 코드를 입력하면 교육 대상과 주제가 자동으로 적용됩니다. QR을 받은 경우 카메라로 바로 스캔하세요.
                  </p>
                  <input
                    id="mv-class-code"
                    type="text"
                    required
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={20}
                    disabled={loading}
                    aria-describedby="fp-code-hint"
                    value={classCode}
                    onChange={(e) => { setClassCode(e.target.value.toUpperCase()); setError(null); }}
                    placeholder="수업 코드 입력"
                    className="mt-4 h-12 w-full rounded-xl border border-[#c9d3dd] bg-[#F9FAFB] px-4 font-mono text-base tracking-wider placeholder:font-sans placeholder:tracking-normal focus:border-[#1C8254] focus:bg-white"
                  />
                </div>
              )}
              {course && (
                <section aria-label="수업 정보" className="rounded-2xl border border-[#D1E7DC] bg-[#f2faf6] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#116443]">{qr ? "QR 수업 참여" : "수업 참여 · " + course.code}</span>
                    {!qr && (
                      <button type="button" className="min-h-11 px-1 text-sm font-semibold text-[#385866] underline underline-offset-4"
                        disabled={loading || entering} onClick={() => { setPreview(null); setError(null); setPassword(""); }}>
                        코드 변경
                      </button>
                    )}
                  </div>
                  <h2 className="mt-1.5 break-words text-xl font-bold text-[#182e43]">{course.name}</h2>
                  {program ? (
                    <>
                      <p className="mt-2 break-keep text-sm font-semibold leading-relaxed text-[#19513c]">
                        {AUDIENCE_META[program.audience].label} 과정 · {programTitle(program)}
                        {program.topics.length === 1 && " · " + topicSubtitle(program.audience, program.topics[0]!)}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-[#d4e4da] pt-3 text-sm text-[#385462]">
                        <span>시작 자금 <strong>{program.startingCash.toLocaleString("ko-KR")}원</strong></span>
                        <span>수업 시간 <strong>{program.durationMinutes}분</strong></span>
                      </div>
                    </>
                  ) : (
                    <label className="mt-4 block text-sm text-[#30485a]">
                      기존 수업의 참여 코스
                      <select value={legacyGrade} onChange={(e) => setLegacyGrade(e.target.value as GradeTrack)}
                        className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base">
                        {Object.values(GRADE_TRACK_META).map((track) => (
                          <option key={track.id} value={track.id}>{track.shortLabel} · {track.startingCash.toLocaleString("ko-KR")}원</option>
                        ))}
                      </select>
                    </label>
                  )}
                </section>
              )}
            </div>
          </div>

          {/* 좌측 (5컬럼): 실시간 3D 매트 클레이 캐릭터 스테이지 */}
          <div className="contents lg:col-span-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block lg:space-y-6">
            <div className={`min-w-0 rounded-2xl border border-[#E5E7EB] bg-white p-3 sm:p-6 ${checkingCode ? "hidden lg:block" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#1A1D23]">
                    내 3D 캐릭터
                  </h2>
                  <p className="mt-1 text-[13px] text-[#6B7280]">
                    얼굴과 헤어스타일, 의상을 직접 꾸며 보세요.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F3FBF7] px-2.5 py-1 text-[12px] font-semibold text-[#156A45]">
                  꾸미기 무료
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
                  disabled={!interactive}
                  onClick={() => setWardrobeOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#1C8254] text-[13px] font-semibold text-white hover:bg-[#156A45] disabled:opacity-50"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  스타일 꾸미기
                </button>
                <button
                  type="button"
                  disabled={!interactive}
                  onClick={handleRandomAvatar}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white text-[13px] font-semibold text-[#1A1D23] hover:border-[#1C8254]/40 hover:bg-[#F3FBF7] disabled:opacity-50"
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
              <ul className="mt-2 divide-y divide-[#E5E7EB] text-[14px]">
                {[
                  ["기업·기관 임직원 연수", "자산관리, 투자 의사결정, 금융 이해력"],
                  ["대학생·사회초년생 교육", "월급 관리, 신용관리, 재무설계"],
                  ["초·중·고 금융교육", "경제 개념, 소비 습관, 모의투자"],
                ].map(([title, description]) => (
                  <li key={title} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3.5">
                    <strong className="font-semibold text-[#182c41]">{title}</strong>
                    <span className="text-[13px] text-[#536577]">{description}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className={`min-w-0 space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-3 min-[440px]:p-6 sm:space-y-6 sm:p-8 lg:col-span-7 lg:col-start-6 lg:row-start-2 lg:rounded-t-none lg:border-t-0 lg:pt-6 ${checkingCode ? "max-lg:-mt-5 max-lg:rounded-t-none max-lg:border-t-0" : ""}`}>
            {!checkingCode && (mode === "quick" ? (
                <div>
                  <label
                    htmlFor="mv-nickname"
                    className="mb-1.5 block text-[13px] font-semibold text-[#374151]"
                  >
                    닉네임 <span className="text-[#1C8254]">*</span>
                  </label>
                  <input
                    id="mv-nickname"
                    disabled={!interactive}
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
            ) : (
              <div className="space-y-4">
                <h3 className="text-base font-bold">참여자 계정 로그인</h3>
                <p className="text-[13px] leading-relaxed text-[#4B5563]">
                  기존 캐릭터가 있으면 저장된 모습으로 입장해요. 입장 후 옷장에서 바꿀 수 있어요.
                </p>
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
            ))}

            {needsTurnstile && (
              <div className="fp-verification flex w-full min-w-0 flex-col items-center rounded-xl bg-[#F9FAFB] py-3 ring-1 ring-inset ring-[#E5E7EB]">
                <div ref={turnstileContainerRef} className="grid w-full justify-items-center leading-none" />
                <p role="status" className="flex items-center gap-1.5 px-2 text-center text-sm leading-5 break-keep text-[#374151]">
                  {!verifyGuest ? (
                    <><ShieldCheck aria-hidden="true" className="size-4 shrink-0" />닉네임을 입력하면 보안 확인이 시작됩니다.</>
                  ) : turnstileToken ? (
                    <><CircleCheck aria-hidden="true" className="size-4 text-[#156A45]" />보안 확인 완료</>
                  ) : verification === "error" ? (
                    verificationError || "보안 확인을 불러오지 못했습니다. 다시 시도해 주세요."
                  ) : verification === "slow" ? (
                    "보안 확인이 평소보다 오래 걸리고 있습니다."
                  ) : verification === "interactive" ? (
                    <span className="mt-2">‘사람인지 확인하십시오’ 옆의 체크박스를 눌러 주세요.</span>
                  ) : (
                    <><ShieldCheck aria-hidden="true" className="size-4 shrink-0" />보안 확인 중입니다.</>
                  )}
                </p>
                {verifyGuest && !turnstileToken && verification !== "checking" && !entering && (
                  <button
                    type="button"
                    className="min-h-11 px-4 text-sm font-semibold text-[#156A45] underline"
                    onClick={() => {
                      setVerification("checking");
                      setChallengeRevision((n) => n + 1);
                    }}
                  >
                    확인란 다시 불러오기
                  </button>
                )}
              </div>
            )}

            {restored && (
              <p role="status" className="rounded-xl bg-[#EFF8F4] px-4 py-3 text-sm leading-5 text-[#145738]">
                최신 버전으로 입장 화면을 다시 열었습니다.{" "}
                {checkingCode ? "수업 코드를 다시 확인해 주세요." : mode === "account"
                  ? "아이디와 비밀번호를 다시 입력해 주세요." : "선택한 내용을 확인하고 시작해 주세요."}
              </p>
            )}
            {error && (
              <div role="alert" className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#A12121]">
                {typeof error === "string" ? error : (
                  <>
                    <p>{error.reload}</p>
                    <button type="button" className="mt-1 min-h-12 font-bold underline" onClick={() => reloadEntry(true)}>
                      입장 화면 다시 불러오기
                    </button>
                  </>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={!interactive || loading || entering || (checkingCode && !classCode.trim()) || (needsTurnstile && (!verifyGuest || !turnstileToken))}
              className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1C8254] text-[16px] font-semibold text-white shadow-sm hover:bg-[#156A45] disabled:opacity-45"
            >
              <span>
                {checkingCode ? (loading ? "수업 확인 중..." : "수업 확인하기") : loading || entering ? "입장하고 있어요..." : "핀플레이 시작하기"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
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
