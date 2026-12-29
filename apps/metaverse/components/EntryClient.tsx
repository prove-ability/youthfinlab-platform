"use client";

import Image from "next/image";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, useRouter } from "next/navigation";
import { requestCampusFullscreen } from "@/lib/campus-screen";
import { saveEntryDraft, takeEntryDraft } from "@/lib/entry-recovery";
import { loginWithAccount, quickJoinMetaverse, previewFinplayClass, type ClassPreview } from "@/actions/auth";
import { createQRGuestSession } from "@/actions/qr-auth";
import {
  AUDIENCE_META,
  GRADE_TRACK_META,
  finplayMapTheme,
  MAP_THEME_META,
  programTitle,
  topicSubtitle,
  createRandomFreeAvatarStyle,
  DEFAULT_AVATAR_CHARACTER_ID,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { ArrowRight, X, CircleCheck, ShieldCheck, RotateCw, Shuffle, SlidersHorizontal } from "lucide-react";
import { ProgramLanding } from "@/components/program/ProgramHeader";
import { HomeBackdrop, ProgramShowcase } from "@/components/program/ProgramShowcase";
import studio from "@/components/program/ClassStudio.module.css";

const Avatar3DViewer = lazy(() =>
  import("@/components/metaverse/Avatar3DViewer").then((m) => ({ default: m.Avatar3DViewer })),
);
const AvatarWardrobeModal = lazy(() =>
  import("@/components/modals/AvatarWardrobeModal").then((m) => ({ default: m.AvatarWardrobeModal })),
);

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
  }).finally(() => {
    pendingTurnstile = undefined;
  });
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
const cityStyle: EquippedCosmetics = {
  character: "char-female-a",
  appearance: { hair: "bun", hairColor: "#3B2822", skin: "#FFCFAA" },
};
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
  const [course, setPreview] = useState(initialClass);
  const [showCode, setShowCode] = useState(Boolean(initialClassCode && !initialClass));
  const codeDialog = useRef<HTMLDialogElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const courseHeading = useRef<HTMLHeadingElement>(null);
  const checkingCode = !course;
  const mode = course?.loginMethod === "account" ? "account" : "quick";
  const [nickname, setNickname] = useState("");
  const [classCode, setClassCode] = useState(initialClassCode);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [legacyGrade, setLegacyGrade] = useState<GradeTrack>(initialGrade ?? "elementary");
  const program = course?.program;
  const gradeTrack = program ? AUDIENCE_META[program.audience].gradeTrack : legacyGrade;
  const [avatarColor, setAvatarColor] = useState("#1C8254");
  const [customStyle, setEquipped] = useState<EquippedCosmetics | null>(null);
  const theme = finplayMapTheme(program);
  const adult = program?.audience === "adult";
  const equipped = customStyle ?? (theme === "yeouido" ? cityStyle : adult ? adultStyle : schoolStyle);
  const displayNickname = !checkingCode && mode === "quick" ? nickname.trim() : "";
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | { reload: string } | null>(
    initialClassCode && !initialClass ? "진행 중인 수업을 찾을 수 없습니다. 코드를 확인해 주세요." : null,
  );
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
    window.dispatchEvent(new Event("finplay:interactive"));
    const draft = takeEntryDraft(recoveryScope);
    if (draft) {
      setClassCode(draft.classCode);
      // A recovered code needs a fresh check unless the server just verified it.
      if (!qr && (!initialClass || draft.classCode !== initialClassCode)) {
        setPreview(null);
        setShowCode(true);
      }
      setNickname(draft.nickname);
      setLegacyGrade(draft.legacyGrade);
      setAvatarColor(draft.avatarColor);
      setEquipped(draft.customStyle);
      setError(null);
      setRestored(true);
    }
    setInteractive(true);
  }, [recoveryScope, initialClassCode, initialClass, qr]);

  useEffect(() => {
    if (showCode && codeDialog.current && !codeDialog.current.open) {
      codeDialog.current.showModal();
      codeField.current?.focus();
    }
  }, [showCode]);

  // Move focus during the screen change, before a quick tap on the nickname field.
  useLayoutEffect(() => {
    if (course && course !== initialClass) {
      window.scrollTo(0, 0);
      courseHeading.current?.focus({ preventScroll: true });
    }
  }, [course, initialClass]);

  function reloadEntry(manual: boolean) {
    const saved = saveEntryDraft(recoveryScope, {
      inClass: true,
      classCode,
      nickname: mode === "quick" ? nickname : "",
      legacyGrade,
      avatarColor,
      customStyle,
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
      setError({
        reload:
          "핀플레이가 업데이트됐습니다. 이 브라우저에서는 입력을 저장할 수 없어 새로 불러오면 다시 입력해야 합니다.",
      });
    } else {
      setError({
        reload: checkingCode
          ? "수업 정보를 받지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요."
          : "입장 결과를 확인하지 못했습니다. 연결을 확인한 뒤 입장 화면을 다시 불러와 주세요.",
      });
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
    if (!verifyGuest || !turnstileScriptReady || turnstileToken || verification !== "checking" || entering)
      return;
    const timeout = window.setTimeout(() => setVerification("slow"), VERIFICATION_WAIT_MS);
    return () => window.clearTimeout(timeout);
  }, [verifyGuest, turnstileScriptReady, turnstileToken, verification, challengeRevision, entering]);

  useEffect(() => {
    if (!verifyGuest || turnstileScriptReady) return;
    let active = true;
    loadTurnstile().then(
      () => {
        if (active) setTurnstileScriptReady(true);
      },
      () => {
        if (active) setVerification("error");
      },
    );
    return () => {
      active = false;
    };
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
        setVerification((state) => (state === "interactive" ? "checking" : state));
      },
      "unsupported-callback": () =>
        clear(
          "이 브라우저에서는 보안 확인을 진행할 수 없습니다. 최신 버전으로 업데이트하거나 다른 브라우저로 열어 주세요.",
        ),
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
    if (!course) {
      const dialog = codeDialog.current;
      if (!dialog?.open || !classCode.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const result = await previewFinplayClass(classCode.trim());
        if (!dialog.open) return;
        if (result) {
          dialog.close();
          setShowCode(false);
          setClassCode(result.code);
          setPreview(result);
        } else {
          setError("진행 중인 수업을 찾을 수 없습니다. 강사가 안내한 코드를 확인해 주세요.");
        }
      } catch (cause) {
        if (dialog.open) reloading = handleRequestError(cause);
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
              classCode: course.code,
              avatarColor,
              equipped,
              turnstileToken: needsTurnstile ? turnstileToken : undefined,
            })
          : await loginWithAccount({
              loginId,
              password,
              classCode: course.code,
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

  const feedback = (
    <>
      {restored && (
        <p role="status" className="rounded-lg bg-[var(--accent)] px-4 py-3 text-sm leading-5">
          최신 버전으로 입장 화면을 다시 열었습니다.{" "}
          {checkingCode
            ? "수업 코드를 다시 확인해 주세요."
            : mode === "account"
              ? "아이디와 비밀번호를 다시 입력해 주세요."
              : "선택한 내용을 확인하고 시작해 주세요."}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-lg bg-[var(--error-bg)] px-4 py-3 text-sm font-medium text-[color:var(--error-text)]"
        >
          {typeof error === "string" ? (
            error
          ) : (
            <>
              <p>{error.reload}</p>
              <button
                type="button"
                className="mt-1 min-h-12 font-bold underline"
                onClick={() => reloadEntry(true)}
              >
                입장 화면 다시 불러오기
              </button>
            </>
          )}
        </div>
      )}
    </>
  );

  if (!course) {
    return (
      <ProgramLanding ready={interactive && !loading} onEnter={() => setShowCode(true)}>
        <main>
          <ProgramShowcase />
        </main>
        {showCode && (
          <dialog
            ref={codeDialog}
            aria-labelledby="fp-join-title"
            onClose={() => {
              setShowCode(false);
              setError(null);
              setRestored(false);
            }}
            className="m-auto max-h-[90dvh] w-[min(440px,92vw)] overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-6 text-[color:var(--ink)] shadow-2xl sm:p-8"
          >
            <form onSubmit={handleSubmit}>
              <h2 id="fp-join-title" className="pr-8 text-[25px] font-bold tracking-tight">
                수업에 참여하기
              </h2>
              <p id="fp-code-hint" className="mt-3 mb-5 text-[15px] leading-relaxed text-[color:var(--hint)]">
                강사에게 받은 수업 코드를 입력해 주세요.
                <br />
                QR 코드가 있다면 카메라로 스캔해 주세요.
              </p>
              <label htmlFor="mv-class-code" className="text-sm font-bold">
                수업 코드
              </label>
              <input
                ref={codeField}
                id="mv-class-code"
                type="text"
                required
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                maxLength={20}
                readOnly={loading}
                aria-describedby="fp-code-hint"
                aria-invalid={typeof error === "string" || undefined}
                value={classCode}
                onChange={(e) => {
                  setClassCode(e.target.value.toUpperCase());
                  setError(null);
                }}
                placeholder="수업 코드 입력"
                className="mt-2 mb-3 h-13 w-full rounded-lg border border-[var(--edge)] bg-[var(--subtle)] px-4 text-[17px] font-semibold tracking-wider placeholder:font-normal placeholder:tracking-normal"
              />
              {feedback}
              <button
                type="submit"
                disabled={!interactive || loading || !classCode.trim()}
                className="mt-2 flex min-h-13 w-full items-center justify-center gap-2 rounded-lg bg-[var(--primary)] font-bold text-[color:var(--on-primary)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                {loading ? "수업 확인 중..." : "수업 확인하기"}
                <ArrowRight aria-hidden="true" size={18} />
              </button>
            </form>
            <button
              type="button"
              aria-label="닫기"
              onClick={() => codeDialog.current?.close()}
              className="absolute top-3 right-3 grid size-11 place-items-center rounded-lg hover:bg-[var(--accent)]"
            >
              <X aria-hidden="true" size={22} />
            </button>
          </dialog>
        )}
      </ProgramLanding>
    );
  }

  return (
    <ProgramLanding>
      <main className={studio.main}>
        <form onSubmit={handleSubmit} className={studio.layout}>
          <section aria-label="수업 정보" className={studio.course}>
            <div className={studio.code}>
              <span>{qr ? "QR 수업 참여" : "수업 참여 · " + course.code}</span>
              {!qr && (
                <button
                  type="button"
                  className={studio.change}
                  disabled={loading || entering}
                  onClick={() => {
                    setPreview(null);
                    setShowCode(true);
                    setError(null);
                    setLoginId("");
                    setPassword("");
                  }}
                >
                  코드 변경
                </button>
              )}
            </div>
            <h1 ref={courseHeading} tabIndex={-1}>
              {course.name}
            </h1>
            {program ? (
              <>
                <p className={studio.description}>
                  {AUDIENCE_META[program.audience].label} 과정 · {programTitle(program)}
                  {program.topics.length === 1 && " · " + topicSubtitle(program.audience, program.topics[0]!)}
                </p>
                <div className={studio.facts}>
                  <span>
                    시작 자금 <strong>{program.startingCash.toLocaleString("ko-KR")}원</strong>
                  </span>
                  <span>
                    수업 시간 <strong>{program.durationMinutes}분</strong>
                  </span>
                </div>
              </>
            ) : (
              <label className={studio.track}>
                기존 수업의 참여 코스
                <select value={legacyGrade} onChange={(e) => setLegacyGrade(e.target.value as GradeTrack)}>
                  {Object.values(GRADE_TRACK_META).map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.shortLabel} · {track.startingCash.toLocaleString("ko-KR")}원
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className={studio.destination}>
              <Image unoptimized loading="eager" src={theme === "yeouido" ? "/program/yeouido.webp" : "/program/campus-1280.webp"}
                alt="" width={76} height={46} decoding="async" />
              <span><strong>{MAP_THEME_META[theme].label}</strong>에 입장합니다</span>
            </div>
          </section>
          <section className={studio.character} aria-label="내 캐릭터">
            <div className={studio.stage}>
              <HomeBackdrop />
              <h2>{displayNickname || "내 캐릭터"}</h2>
              <div className={studio.model}>
                <Suspense fallback={<div role="status">캐릭터 불러오는 중…</div>}>
                  <Avatar3DViewer color={avatarColor} equipped={equipped} paused={wardrobeOpen} size={352} />
                </Suspense>
              </div>
              <p>
                <RotateCw aria-hidden="true" size={14} />
                드래그로 회전 · 누르면 인사
              </p>
            </div>
            <div className={studio.actions}>
              <button
                type="button"
                disabled={!interactive}
                onClick={(event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  setWardrobeOpen(true);
                }}
                aria-haspopup="dialog"
                className={studio.customize}
              >
                <SlidersHorizontal aria-hidden="true" size={16} />
                스타일 꾸미기
              </button>
              <button
                type="button"
                disabled={!interactive}
                onClick={handleRandomAvatar}
                className={studio.shuffle}
              >
                <Shuffle aria-hidden="true" size={16} />
                랜덤 조합
              </button>
            </div>
          </section>
          <div className={studio.join}>
            {mode === "quick" ? (
              <div>
                <label htmlFor="mv-nickname">
                  닉네임 <span aria-hidden="true">*</span>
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
                />
              </div>
            ) : (
              <div className={studio.account}>
                <h2>참여자 계정 로그인</h2>
                <p>기존 캐릭터가 있으면 저장된 모습으로 입장해요. 입장 후 옷장에서 바꿀 수 있어요.</p>
                <div className={studio.fields}>
                  <div>
                    <label htmlFor="mv-login-id">
                      아이디 <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="mv-login-id"
                      type="text"
                      autoComplete="username"
                      required
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="mv-password">
                      비밀번호 <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="mv-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {needsTurnstile && (
              <div className={`fp-verification ${studio.verification}`}>
                <div ref={turnstileContainerRef} className="grid w-full justify-items-center leading-none" />
                <p role="status">
                  {!verifyGuest ? (
                    <>
                      <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
                      닉네임을 입력하면 보안 확인이 시작됩니다.
                    </>
                  ) : turnstileToken ? (
                    <>
                      <CircleCheck aria-hidden="true" className="size-4 text-[var(--primary)]" />
                      보안 확인 완료
                    </>
                  ) : verification === "error" ? (
                    verificationError || "보안 확인을 불러오지 못했습니다. 다시 시도해 주세요."
                  ) : verification === "slow" ? (
                    "보안 확인이 평소보다 오래 걸리고 있습니다."
                  ) : verification === "interactive" ? (
                    <span className="mt-2">‘사람인지 확인하십시오’ 옆의 체크박스를 눌러 주세요.</span>
                  ) : (
                    <>
                      <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
                      보안 확인 중입니다.
                    </>
                  )}
                </p>
                {verifyGuest && !turnstileToken && verification !== "checking" && !entering && (
                  <button
                    type="button"
                    className="min-h-11 px-4 text-sm font-semibold text-[var(--primary)] underline"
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

            {feedback}

            <button
              type="submit"
              disabled={
                !interactive || loading || entering || (needsTurnstile && (!verifyGuest || !turnstileToken))
              }
              className={studio.start}
            >
              <span>{loading || entering ? "입장하고 있어요..." : "핀플레이 시작하기"}</span>
              <ArrowRight aria-hidden="true" size={18} />
            </button>
          </div>
        </form>

        {wardrobeOpen && (
          <Suspense
            fallback={
              <p role="status" className="p-4 text-center">
                옷장 불러오는 중…
              </p>
            }
          >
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
          </Suspense>
        )}
      </main>
    </ProgramLanding>
  );
}
