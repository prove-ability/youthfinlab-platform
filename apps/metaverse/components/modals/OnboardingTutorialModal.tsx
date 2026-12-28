"use client";

import { useState } from "react";
import { DialogModal } from "@/components/ui/DialogModal";
import { SPRINT_MS } from "@/lib/campus-boost";
import {
  AUDIENCE_META,
  formatWon,
  GRADE_TRACK_META,
  programTitle,
  topicSubtitle,
  type FinplayProgram,
  type GradeTrack,
  type TownZoneId,
} from "@repo/utils/metaverse";

interface OnboardingTutorialModalProps {
  open: boolean;
  nickname: string;
  gradeTrack: GradeTrack;
  program: FinplayProgram | null;
  programLocked: boolean;
  classroom?: boolean;
  onClose: () => void;
  onStart?: () => void;
  onQuickStart?: (zone: TownZoneId) => void;
}

const STEPS = ["퀴즈", "저축", "상점"];

export function OnboardingTutorialModal({
  open,
  nickname,
  gradeTrack,
  program,
  programLocked,
  classroom,
  onClose,
  onStart,
  onQuickStart,
}: OnboardingTutorialModalProps) {
  const [step, setStep] = useState(0);
  const trackMeta = GRADE_TRACK_META[gradeTrack];
  const adult = program?.audience === "adult";
  const course = program
    ? `${AUDIENCE_META[program.audience].label} 과정 · ${programTitle(program)}`
    : trackMeta.label;
  const funds = formatWon(program?.startingCash ?? trackMeta.startingCash);

  const handleFinish = (zone?: TownZoneId) => {
    onClose();
    if (zone && onQuickStart) {
      onQuickStart(zone);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="핀플레이 3단계 이용 안내"
      subtitle={`${nickname ? nickname + "님, " : ""}환영합니다.`}
      icon="🗺️"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 break-keep">
          <p className="text-sm font-bold text-emerald-800">{course}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-slate-600">
            <span>시작 자금 {funds}</span>
            {program && programLocked && <span>교육 시간 {program.durationMinutes}분</span>}
          </p>
        </div>
        {/* 진행 단계 바 */}
        <div className="flex items-center gap-2" role="group" aria-label="이용 안내 단계">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`min-h-11 flex-1 rounded-lg text-xs font-semibold transition-colors ${
                idx === step ? "bg-emerald-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
              aria-current={idx === step ? "step" : undefined}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>

        {/* 1단계: 주제별 금융 퀴즈 */}
        {step === 0 && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-blue-50/80 p-3 ring-1 ring-blue-200 sm:p-5">
              <h2 className="break-keep text-lg font-extrabold text-slate-900 sm:text-xl">
                {adult ? "2F OX 아레나 · 금융 퀴즈 센터" : "🏀 2F 체육관 OX 아레나 · 🏫 2F 금융 교실"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {program ? (
                  <>
                    <strong>{program.topics.map((topic) => topicSubtitle(program.audience, topic)).join(", ")}</strong>
                    에 관한 퀴즈를 풀어 보세요. 연속 정답에는 추가 보상이 있습니다.
                  </>
                ) : (
                  <>핀플레이에는 <strong>두 가지 금융 퀴즈</strong>가 준비되어 있어요!
                  정답을 맞히면 보상금을 받고, 연속 정답 보너스도 받을 수 있어요.</>
                )}
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3 ring-1 ring-blue-100">
                  <p className="text-sm font-bold text-blue-900">⭕ OX 퀴즈 광장</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {classroom
                      ? "20초 안에 O 또는 X 칸으로 걸어가세요. 시간이 끝난 순간의 위치로 답을 정하고 4초 동안 해설을 읽어요."
                      : "지도 위 O 또는 X 발판으로 이동하거나 버튼으로 답을 선택하세요."}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3 ring-1 ring-violet-100">
                  <p className="text-sm font-bold text-violet-900">🎓 단답 퀴즈 센터</p>
                  <p className="mt-1 text-xs text-slate-600">
                    답을 직접 입력하세요. 경제신문이 있으면 초성 힌트를 볼 수 있습니다.
                  </p>
                </div>
              </div>
            </div>
            <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              방향키·WASD·화면 아래 방향 패드로 걷거나 지도에서 목적지를 누르세요.
              <strong className="block text-sky-800">
                운동장 아래 파란 화살표 발판을 지나면 {SPRINT_MS / 1000}초 동안 달립니다.
              </strong>
              {classroom
                ? "대화에서 우리 반과 이야기하거나 친구를 눌러 콕 찔러 보세요."
                : <>왼쪽 위 <strong>메뉴</strong>에서도 구역을 선택할 수 있어요.</>}
            </p>
          </div>
        )}

        {/* 2단계: 은행 저축 & 이자 */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-emerald-50/80 p-5 ring-1 ring-emerald-200">
              <h2 className="text-xl font-extrabold text-slate-900">
                🏦 중앙은행에 저축하고 이자 받기
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                퀴즈를 <strong>3문항</strong> 풀 때마다 타운의 하루(Day)가 지나며
                은행 저축 잔액에 자동으로 이자가 붙어요!
              </p>
              <div className="mt-4 rounded-xl bg-white p-4 ring-1 ring-emerald-100">
                <p className="text-sm font-bold text-emerald-900">
                  현재 적용 금리: {Math.round(trackMeta.baseInterestRate * 100)}% (
                  {trackMeta.interestType === "simple" ? "단리" : "복리"})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  은행에서 <strong>저축 목표</strong>를 정하고, 수입이 생길 때마다 얼마씩 적립할지 계획해 보세요.
                </p>
              </div>
            </div>
            <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              💡 하루가 바뀌면 예상치 못한 지출이나 할인 행사가 생길 수 있습니다. 남은 예산을 확인해 보세요.
            </p>
          </div>
        )}

        {/* 3단계: 꾸미기 vs 경제 자산 상점 & 리포트 */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-amber-50/80 p-5 ring-1 ring-amber-200">
              <h2 className="text-xl font-extrabold text-slate-900">
                {adult ? "라이프스타일 숍 · 마이룸 · 금융 리포트" : "🛍️ 상점 · 🏠 마이룸 · 📊 리포트"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                예산 안에서 <strong>경제 도구</strong>와{" "}
                <strong>마이룸 가구</strong> 중 어떤 항목에 얼마를 쓸지 결정해 보세요.
              </p>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-violet-200">
                  <p className="text-sm font-bold text-violet-900">🛡️ 자산 · 경제 도구</p>
                  <p className="mt-1 text-xs text-slate-600">
                    생활 보험권(돌발 지출 방어), 황금 저금통(이자 +3%p), 경제신문(힌트), 자전거
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-amber-200">
                  <p className="text-sm font-bold text-amber-900">👑 스타일 꾸미기 & 마이룸</p>
                  <p className="mt-1 text-xs text-slate-600">
                    지도 아래쪽에서 무료로 스타일을 바꾸고, 메뉴에서 금융 리포트를 이미지로 저장할 수 있어요.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 하단 내비게이션 버튼 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => prev - 1)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              ← 이전
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              건너뛰기
            </button>
          )}

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => prev + 1)}
              className="rounded-xl bg-emerald-700 px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
            >
              다음 단계 ({step + 2}/{STEPS.length}) →
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {onQuickStart && (
                <>
                  <button
                    type="button"
                    onClick={() => handleFinish("ox_plaza")}
                    className="rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100"
                  >
                    ⭕ OX 퀴즈 바로 시작
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFinish("quiz_center")}
                    className="rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-bold text-violet-800 hover:bg-violet-100"
                  >
                    🎓 단답 퀴즈 바로 시작
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onStart?.();
                  handleFinish();
                }}
                className="min-h-11 rounded-xl bg-[#19391f] px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-900"
              >
                핀플레이 시작하기!
              </button>
            </div>
          )}
        </div>
      </div>
    </DialogModal>
  );
}
