"use client";

import { useState } from "react";
import type { TownStateDto } from "@/actions/game";
import {
  AUDIENCE_META,
  BICYCLE_ITEM_ID,
  FINPLAY_TOPICS,
  formatWon,
  GOLDEN_PIGGYBANK_ITEM_ID,
  GRADE_TRACK_META,
  INSURANCE_ITEM_ID,
  NEWSPAPER_ITEM_ID,
  programTitle,
  TOPIC_META,
  type FinplayProgram,
  type FinplayTopic,
  type GradeTrack,
} from "@repo/utils/metaverse";
import {
  BarChart3,
  HelpCircle,
  LogOut,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Avatar3DSnapshot } from "./Avatar3DSnapshot";

interface HudBarProps {
  state: TownStateDto;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onOpenMyRoom?: () => void;
  onOpenReport: () => void;
  onOpenTutorial: () => void;
  onOpenFlashSale: () => void;
  onSwitch: (choice: GradeTrack | FinplayTopic[]) => void;
  switching: boolean;
  switchError: string | null;
  quizInProgress: boolean;
  onLogout: () => void;
}

function TopicSwitcher({
  program,
  onSwitch,
  quizInProgress,
  switching,
}: Pick<HudBarProps, "onSwitch" | "quizInProgress" | "switching"> & { program: FinplayProgram }) {
  const current = program.topics.length === 1 ? program.topics[0]! : "all";
  const [choice, setChoice] = useState<FinplayTopic | "all">(current);
  return (
    <form
      className="grid w-full min-w-0 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
      onSubmit={(event) => {
        event.preventDefault();
        if (quizInProgress || switching || choice === current) return;
        onSwitch(choice === "all" ? [...FINPLAY_TOPICS] : [choice]);
      }}
    >
      <label className="grid min-w-0 gap-1 text-xs font-semibold text-slate-700 sm:flex sm:items-center sm:gap-2">
        체험 주제
        <select
          className="min-h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-base text-slate-900 sm:text-sm"
          value={choice}
          disabled={quizInProgress || switching}
          onChange={(event) => {
            const next = FINPLAY_TOPICS.find((topic) => topic === event.target.value);
            setChoice(next ?? "all");
          }}
        >
          {FINPLAY_TOPICS.map((id) => (
            <option key={id} value={id}>{TOPIC_META[id].label}</option>
          ))}
          <option value="all">전체 주제 통합 체험</option>
        </select>
      </label>
      <button
        type="submit"
        disabled={quizInProgress || switching || choice === current}
        className="min-h-11 rounded-lg bg-emerald-800 px-3 text-sm font-bold text-white hover:bg-emerald-900 disabled:bg-slate-200 disabled:text-slate-600"
      >
        {switching ? "변경 중" : "주제 변경"}
      </button>
      {quizInProgress && (
        <p className="basis-full text-xs text-slate-600">OX 퀴즈를 마치거나 종료한 뒤 주제를 변경할 수 있습니다.</p>
      )}
    </form>
  );
}

export function HudBar({
  state,
  sfxEnabled,
  onToggleSfx,
  onOpenMyRoom,
  onOpenReport,
  onOpenTutorial,
  onOpenFlashSale,
  onSwitch,
  switching,
  switchError,
  quizInProgress,
  onLogout,
}: HudBarProps) {
  const { program, programLocked } = state;
  const trackMeta = GRADE_TRACK_META[state.gradeTrack];
  const qtyMap = new Map(
    state.ownedItems.map((item) => [item.itemId, item.quantity]),
  );
  const insuranceQty = qtyMap.get(INSURANCE_ITEM_ID) ?? 0;
  const newspaperQty = qtyMap.get(NEWSPAPER_ITEM_ID) ?? 0;
  const hasPiggy = (qtyMap.get(GOLDEN_PIGGYBANK_ITEM_ID) ?? 0) > 0;
  const hasBike = (qtyMap.get(BICYCLE_ITEM_ID) ?? 0) > 0;

  return (
    <header className="w-full rounded-2xl border border-slate-200/80 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur">
      {program && (
        <section aria-label="참여 프로그램" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
          <div aria-live="polite" aria-atomic="true" className="min-w-0 break-keep">
            <p className="text-xs font-bold text-emerald-800">
              {AUDIENCE_META[program.audience].label} 과정 · {programLocked ? "수업 참여" : "자유 체험"}
            </p>
            <p className="my-1 font-bold text-slate-900">{programTitle(program)}</p>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
              <span>시작 자금 {formatWon(program.startingCash)}</span>
              {programLocked && <span>교육 시간 {program.durationMinutes}분</span>}
            </p>
          </div>
          {!programLocked && state.classStatus === "active" && (
            <TopicSwitcher
              key={program.topics.join("-")}
              program={program}
              onSwitch={onSwitch}
              switching={switching}
              quizInProgress={quizInProgress}
            />
          )}
        </section>
      )}
      {switchError && <p role="alert" className="mb-3 text-sm text-rose-800">{switchError}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* 좌측: 아바타 + 참여자 정보 */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMyRoom}
            title="아바타 옷장 & 마이룸 열기"
            aria-label="아바타 옷장 및 마이룸 열기"
            className="rounded-xl bg-emerald-50/80 p-0.5 ring-1 ring-emerald-200/70 hover:bg-emerald-100/80 hover:ring-emerald-400"
          >
            <Avatar3DSnapshot
              color={state.avatarColor}
              equipped={state.equipped}
              size={44}
            />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {state.nickname && <span className="break-all font-bold text-slate-900">{state.nickname}</span>}
              {!program && (
                <select
                  aria-label="참여 코스 전환"
                  value={state.gradeTrack}
                  disabled={state.classStatus !== "active" || switching}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "elementary" || val === "middle" || val === "high") {
                      onSwitch(val);
                    }
                  }}
                  className="cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold text-white disabled:cursor-default disabled:opacity-75"
                  style={{ backgroundColor: trackMeta.accentColor }}
                >
                  {Object.values(GRADE_TRACK_META).map(({ id, shortLabel }) => (
                    <option key={id} value={id} className="text-slate-900">
                      {shortLabel}
                    </option>
                  ))}
                </select>
              )}
              <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline">
                {state.classCode}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Day {state.virtualDay}
              </span>
              <span className="flex items-center gap-1" title="3문항 풀이 시 다음 날 이자 정산">
                {Array.from({ length: state.quizzesPerDay }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-2 rounded-full ${
                      idx < state.quizzesSinceDay
                        ? "bg-emerald-500"
                        : "bg-slate-200"
                    }`}
                  />
                ))}
              </span>
              {state.streak >= 2 && (
                <span className="font-semibold text-amber-600">
                  🔥 {state.streak}연속
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 중앙: 지갑 & 보유 경제 도구 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 ring-1 ring-amber-200/80">
            <span className="text-sm">🪙</span>
            <span className="text-xs text-amber-800">현금</span>
            <span className="text-sm font-extrabold text-amber-950">
              {formatWon(state.cash)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 ring-1 ring-emerald-200/80">
            <span className="text-sm">🏦</span>
            <span className="text-xs text-emerald-800">저축</span>
            <span className="text-sm font-extrabold text-emerald-950">
              {formatWon(state.savings)}
            </span>
            <span className="text-[11px] font-semibold text-emerald-700">
              ({Math.round(state.interestRate * 100)}%)
            </span>
          </div>

          <div className="hidden items-center gap-1 md:flex">
            <span
              className={`rounded-lg px-2 py-1 text-xs font-medium ${
                insuranceQty > 0
                  ? "bg-sky-50 text-sky-800 ring-1 ring-sky-200"
                  : "bg-slate-100 text-slate-400"
              }`}
              title="생활 보험권 (돌발 지출 방어)"
            >
              🛡️ {insuranceQty}
            </span>
            <span
              className={`rounded-lg px-2 py-1 text-xs font-medium ${
                newspaperQty > 0
                  ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                  : "bg-slate-100 text-slate-400"
              }`}
              title="경제신문 (퀴즈 힌트)"
            >
              📰 {newspaperQty}
            </span>
            {hasPiggy && (
              <span
                className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900"
                title="황금 저금통 (이자율 +3%p)"
              >
                🐷 +3%p
              </span>
            )}
            {hasBike && (
              <span
                className="rounded-lg bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-900"
                title="스피드 자전거 (이동속도 1.45x)"
              >
                🚲
              </span>
            )}
          </div>
        </div>

        {/* 우측: 반짝세일 / 리포트 / 나가기 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {state.pendingFlashSale && (
            <button
              type="button"
              onClick={onOpenFlashSale}
              className="inline-flex animate-pulse items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              반짝 세일!
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? "효과음 끄기" : "효과음 켜기"}
            aria-pressed={sfxEnabled}
            title={sfxEnabled ? "효과음 켜짐 (클릭해 음소거)" : "효과음 꺼짐 (클릭해 켜기)"}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
              sfxEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "border-slate-200 bg-slate-100 text-slate-400 hover:text-slate-700"
            }`}
          >
            {sfxEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenTutorial}
            aria-label="이용 안내 보기"
            title="3단계 이용 안내"
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">안내</span>
          </button>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            금융 리포트
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="나가기"
            title="나가기"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
