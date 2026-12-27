"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { logoutMetaverse } from "@/actions/auth";
import {
  getNextQuiz,
  submitQuizAnswer,
  switchGradeTrack,
  useNewspaperHint,
  type SubmitQuizResult,
  type TownStateDto,
} from "@/actions/game";
import {
  formatWon,
  NEWSPAPER_ITEM_ID,
  TOWN_ZONES,
  type DayAdvanceResult,
  type GradeTrack,
  type PublicQuizDto,
  type TownZoneId,
} from "@repo/utils/metaverse";
import { HudBar } from "@/components/metaverse/HudBar";
import { TownCanvas } from "@/components/metaverse/TownCanvas";
import { VirtualJoystick } from "@/components/metaverse/VirtualJoystick";
import { QuizCenterModal } from "@/components/modals/QuizCenterModal";
import { BankModal } from "@/components/modals/BankModal";
import { ShopModal } from "@/components/modals/ShopModal";
import { MyRoomModal } from "@/components/modals/MyRoomModal";
import { ReportModal } from "@/components/modals/ReportModal";
import { DayAdvanceModal } from "@/components/modals/DayAdvanceModal";
import { OnboardingTutorialModal } from "@/components/modals/OnboardingTutorialModal";

export function TownClient({ initialState }: { initialState: TownStateDto }) {
  const router = useRouter();
  const [state, setState] = useState<TownStateDto>(initialState);
  const [activeZone, setActiveZone] = useState<TownZoneId | null>(null);
  const [oxPad, setOxPad] = useState<"O" | "X" | null>(null);
  const [joystickDir, setJoystickDir] = useState({ dx: 0, dy: 0 });

  // 열려 있는 모달
  const [openModal, setOpenModal] = useState<
    | "quiz_center"
    | "bank"
    | "shop"
    | "my_room"
    | "report"
    | "day_advance"
    | "onboarding"
    | null
  >(null);
  const [latestDayAdvance, setLatestDayAdvance] =
    useState<DayAdvanceResult | null>(null);

  // 최초 입장 학생에게 3단계 미니 튜토리얼 1회 자동 노출
  useEffect(() => {
    const key = `yfl_metaverse_onboarding_v1_${state.profileId}`;
    try {
      const seen = window.localStorage.getItem(key);
      if (
        !seen &&
        state.report.totalQuizAttempts === 0 &&
        state.ledgerEntries.length === 0
      ) {
        setOpenModal("onboarding");
      }
    } catch {
      // storage 접근 불가 환경 무시
    }
    // profileId 최초 마운트 시에만 판정
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.profileId]);

  const dismissOnboarding = () => {
    try {
      window.localStorage.setItem(
        `yfl_metaverse_onboarding_v1_${state.profileId}`,
        "1",
      );
    } catch {
      // ignore
    }
    setOpenModal(null);
  };

  // OX 광장 실시간 온맵 라운드 상태
  const [oxQuiz, setOxQuiz] = useState<PublicQuizDto | null>(null);
  const [oxCountdown, setOxCountdown] = useState<number>(0);
  const [oxNpcBias, setOxNpcBias] = useState<"O" | "X">("O");
  const [oxHint, setOxHint] = useState<string | null>(null);
  const [oxResult, setOxResult] = useState<SubmitQuizResult | null>(null);
  const [oxBusy, setOxBusy] = useState(false);
  const [oxError, setOxError] = useState<string | null>(null);

  const ownedItemIds = state.ownedItems.map((i) => i.itemId);
  const newspaperCount =
    state.ownedItems.find((i) => i.itemId === NEWSPAPER_ITEM_ID)?.quantity ?? 0;

  const handleStateUpdated = (
    nextState: TownStateDto,
    dayAdvance?: DayAdvanceResult | null,
  ) => {
    setState(nextState);
    if (dayAdvance) {
      setLatestDayAdvance(dayAdvance);
      setOpenModal("day_advance");
    }
  };

  const oxSubmitLockRef = useRef<string | null>(null);

  const startOxRound = async (excludeId?: string) => {
    oxSubmitLockRef.current = null;
    setOxBusy(true);
    setOxError(null);
    setOxResult(null);
    setOxHint(null);
    try {
      const next = await getNextQuiz("ox", excludeId);
      if (!next) {
        setOxError("출제할 OX 문제가 없습니다.");
        return;
      }
      setOxQuiz(next);
      setOxCountdown(20);
      setOxNpcBias(Math.random() < 0.5 ? "O" : "X");
    } catch {
      setOxError("OX 문제를 불러오지 못했습니다.");
    } finally {
      setOxBusy(false);
    }
  };

  const submitOxChoice = async (choice: "O" | "X") => {
    if (
      !oxQuiz ||
      oxBusy ||
      oxResult ||
      oxSubmitLockRef.current === oxQuiz.id
    ) {
      return;
    }
    oxSubmitLockRef.current = oxQuiz.id;
    setOxBusy(true);
    setOxError(null);
    try {
      const res = await submitQuizAnswer({
        quizId: oxQuiz.id,
        answer: choice,
        usedHint: Boolean(oxHint),
      });
      if (!res.success) {
        oxSubmitLockRef.current = null;
        setOxError(res.error);
        return;
      }
      setOxResult(res);
      setOxCountdown(0);
      handleStateUpdated(res.state, res.dayAdvance);
    } catch {
      oxSubmitLockRef.current = null;
      setOxError("정답 제출 중 오류가 발생했습니다.");
    } finally {
      setOxBusy(false);
    }
  };

  const submitOxChoiceRef = useRef(submitOxChoice);
  useEffect(() => {
    submitOxChoiceRef.current = submitOxChoice;
  });

  // OX 카운트다운 타이머 (0초 도달 시 서 있는 발판으로 자동 제출!)
  useEffect(() => {
    if (!oxQuiz || oxResult || oxCountdown <= 0) return;
    const timer = setInterval(() => {
      setOxCountdown((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [oxQuiz, oxResult, oxCountdown]);

  useEffect(() => {
    if (oxQuiz && !oxResult && oxCountdown === 0 && !oxBusy && oxPad) {
      void submitOxChoiceRef.current(oxPad);
    }
  }, [oxQuiz, oxResult, oxCountdown, oxBusy, oxPad]);

  const syncNewspaperCount = (remaining: number) => {
    setState((prev) => ({
      ...prev,
      ownedItems:
        remaining > 0
          ? prev.ownedItems.map((item) =>
              item.itemId === NEWSPAPER_ITEM_ID
                ? { ...item, quantity: remaining }
                : item,
            )
          : prev.ownedItems.filter((item) => item.itemId !== NEWSPAPER_ITEM_ID),
    }));
  };

  const handleUseOxHint = async () => {
    if (!oxQuiz) return;
    const res = await useNewspaperHint(oxQuiz.id);
    if (!res.success) {
      setOxError(res.error);
      return;
    }
    setOxHint(res.hintText);
    syncNewspaperCount(res.remainingNewspapers);
  };

  const handleZoneActivate = (zone: TownZoneId) => {
    if (zone === "ox_plaza") {
      if (!oxQuiz) {
        void startOxRound();
      } else if (oxPad && !oxResult) {
        void submitOxChoice(oxPad);
      }
      return;
    }
    setOpenModal(zone);
  };

  const handleSwitchTrack = async (track: GradeTrack) => {
    const res = await switchGradeTrack(track);
    if (res.success) {
      oxSubmitLockRef.current = null;
      setState(res.state);
      setOxQuiz(null);
      setOxResult(null);
      setOxHint(null);
    }
  };

  const handleLogout = async () => {
    await logoutMetaverse();
    router.push("/");
    router.refresh();
  };

  const activeZoneDef = TOWN_ZONES.find((z) => z.id === activeZone) ?? null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-3 px-3 py-3 sm:px-4">
      <HudBar
        state={state}
        onOpenReport={() => setOpenModal("report")}
        onOpenTutorial={() => setOpenModal("onboarding")}
        onOpenFlashSale={() => {
          setLatestDayAdvance(null);
          setOpenModal("day_advance");
        }}
        onSwitchTrack={handleSwitchTrack}
        onLogout={handleLogout}
      />

      {state.classStatus !== "active" && (
        <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
          ℹ️ 현재 수업이 종료(또는 준비 중) 상태입니다. 용돈 리포트와 용돈기입장은 자유롭게 확인할 수 있어요.
        </div>
      )}

      {/* 실시간 온맵 OX 퀴즈 배너 */}
      {oxQuiz && (
        <section className="rounded-2xl border-2 border-blue-400 bg-white p-4 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 font-bold text-white">
                ⭕ OX 광장 진행중 ❌
              </span>
              <span className="font-bold text-emerald-700">
                보상 {formatWon(oxQuiz.rewardAmount)}
              </span>
              {!oxResult && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                  ⏱ {oxCountdown}초
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setOxQuiz(null);
                setOxResult(null);
                setOxHint(null);
              }}
              className="rounded-lg border px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              OX 광장 종료
            </button>
          </div>

          <p className="mt-2 text-base font-extrabold text-slate-900">
            Q. {oxQuiz.prompt}
          </p>

          {oxHint && (
            <p className="mt-2 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900">
              📰 경제신문 힌트: {oxHint}
            </p>
          )}
          {oxError && (
            <p className="mt-2 text-xs font-semibold text-rose-600">{oxError}</p>
          )}

          {!oxResult ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                {oxCountdown === 0 && !oxPad ? (
                  <strong className="text-rose-600">
                    ⏰ 시간 종료! O 발판 또는 X 발판으로 이동하거나 오른쪽 버튼으로 답을 확정해 주세요.
                  </strong>
                ) : (
                  <>
                    지도 위 <strong>O 발판 / X 발판</strong>으로 걸어가거나 오른쪽 버튼으로 확정하세요!
                  </>
                )}{" "}
                {oxPad && (
                  <span className="ml-1 rounded bg-blue-100 px-2 py-0.5 font-bold text-blue-800">
                    현재 위치: {oxPad} 발판
                  </span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(oxHint) || newspaperCount < 1}
                  onClick={handleUseOxHint}
                  className="rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 disabled:opacity-45"
                >
                  📰 힌트 ({newspaperCount})
                </button>
                <button
                  type="button"
                  disabled={oxBusy}
                  onClick={() => submitOxChoice("O")}
                  className={`rounded-xl px-4 py-1.5 text-sm font-extrabold text-white ${
                    oxPad === "O"
                      ? "bg-blue-700 ring-2 ring-blue-300"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  O 확정
                </button>
                <button
                  type="button"
                  disabled={oxBusy}
                  onClick={() => submitOxChoice("X")}
                  className={`rounded-xl px-4 py-1.5 text-sm font-extrabold text-white ${
                    oxPad === "X"
                      ? "bg-rose-700 ring-2 ring-rose-300"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  X 확정
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`mt-3 rounded-xl p-3 text-sm ${
                oxResult.isCorrect
                  ? "bg-emerald-50 text-emerald-950"
                  : "bg-rose-50 text-rose-950"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>
                  {oxResult.isCorrect
                    ? `🎉 정답! (+${formatWon(oxResult.rewardEarned)})`
                    : `💡 오답! 정답은 ${oxResult.correctAnswerDisplay}입니다.`}
                </strong>
                <button
                  type="button"
                  onClick={() => startOxRound(oxQuiz.id)}
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  다음 OX 문제 →
                </button>
              </div>
              <p className="mt-1 text-xs leading-relaxed opacity-90">
                {oxResult.explanation}
              </p>
            </div>
          )}
        </section>
      )}

      {/* 2D 메타버스 타운 캔버스 */}
      <div className="relative">
        <TownCanvas
          nickname={state.nickname}
          avatarColor={state.avatarColor}
          equipped={state.equipped}
          ownedItemIds={ownedItemIds}
          joystickDir={joystickDir}
          oxRoundActive={Boolean(oxQuiz && !oxResult)}
          oxNpcBias={oxNpcBias}
          disabledInput={openModal !== null}
          onActiveZoneChange={setActiveZone}
          onOxPadChange={setOxPad}
          onZoneActivate={handleZoneActivate}
        />

        {/* 구역 진입 시 하단 플로팅 액션 버튼 */}
        {activeZoneDef && !(activeZoneDef.id === "ox_plaza" && oxQuiz) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <button
              type="button"
              onClick={() => handleZoneActivate(activeZoneDef.id)}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-slate-900/95 px-5 py-2.5 text-sm font-extrabold text-white shadow-xl ring-2 ring-white/40 transition-transform hover:scale-105"
            >
              <span>{activeZoneDef.emoji}</span>
              <span>
                {activeZoneDef.label}{" "}
                {activeZoneDef.id === "ox_plaza" ? "퀴즈 시작" : "들어가기"}
              </span>
              <span className="hidden rounded bg-white/20 px-1.5 py-0.5 text-[11px] sm:inline">
                Space
              </span>
            </button>
          </div>
        )}
      </div>

      {/* 모바일/태블릿 가상 조이스틱 */}
      <VirtualJoystick
        onDirectionChange={(dx, dy) => setJoystickDir({ dx, dy })}
        onAction={() => {
          if (activeZone) handleZoneActivate(activeZone);
        }}
        actionLabel={activeZoneDef ? `${activeZoneDef.emoji} 들어가기` : null}
      />

      {/* 5대 구역 바로가기 바 + 조작 안내 */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {TOWN_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => handleZoneActivate(z.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  activeZone === z.id
                    ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>{z.emoji}</span>
                <span>{z.label}</span>
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            ⌨️ WASD / 방향키 이동 · 🖱️ 지도 클릭 이동 · Space 입장
          </p>
        </div>
      </section>

      {/* 기능별 모달 (활성 모달만 조건부 마운트해 비활성 모달 렌더/DOM 비용 제거) */}
      {openModal === "quiz_center" && (
        <QuizCenterModal
          open
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={handleStateUpdated}
          onNewspaperCountChange={syncNewspaperCount}
        />
      )}
      {openModal === "bank" && (
        <BankModal
          open
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={(next) => setState(next)}
        />
      )}
      {openModal === "shop" && (
        <ShopModal
          open
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={(next) => setState(next)}
        />
      )}
      {openModal === "my_room" && (
        <MyRoomModal
          open
          onClose={() => setOpenModal(null)}
          state={state}
          onStateUpdated={(next) => setState(next)}
          onOpenReport={() => setOpenModal("report")}
        />
      )}
      {openModal === "report" && (
        <ReportModal
          open
          onClose={() => setOpenModal(null)}
          state={state}
        />
      )}
      {openModal === "day_advance" && (
        <DayAdvanceModal
          open
          onClose={() => {
            setOpenModal(null);
            setLatestDayAdvance(null);
          }}
          dayAdvance={latestDayAdvance}
          flashSale={state.pendingFlashSale}
          cash={state.cash}
          onStateUpdated={(next) => setState(next)}
        />
      )}
      {openModal === "onboarding" && (
        <OnboardingTutorialModal
          open
          nickname={state.nickname}
          gradeTrack={state.gradeTrack}
          onClose={dismissOnboarding}
          onQuickStart={(zone) => {
            dismissOnboarding();
            handleZoneActivate(zone);
          }}
        />
      )}
    </div>
  );
}
