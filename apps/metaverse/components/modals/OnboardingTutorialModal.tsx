"use client";

import { useState } from "react";
import { DialogModal } from "@/components/ui/DialogModal";
import {
  formatWon,
  GRADE_TRACK_META,
  type GradeTrack,
  type TownZoneId,
} from "@repo/utils/metaverse";

interface OnboardingTutorialModalProps {
  open: boolean;
  nickname: string;
  gradeTrack: GradeTrack;
  onClose: () => void;
  onStart?: () => void;
  onQuickStart?: (zone: TownZoneId) => void;
}

const TOTAL_STEPS = 3;

export function OnboardingTutorialModal({
  open,
  nickname,
  gradeTrack,
  onClose,
  onStart,
  onQuickStart,
}: OnboardingTutorialModalProps) {
  const [step, setStep] = useState(0);
  const trackMeta = GRADE_TRACK_META[gradeTrack];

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
      subtitle={`${nickname ? nickname + "님 " : ""}환영해요! (${trackMeta.label} · 시작 시드 ${formatWon(trackMeta.startingCash)})`}
      icon="🗺️"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* 진행 단계 바 */}
        <div className="flex items-center gap-2" aria-label="튜토리얼 진행 단계">
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              className={`h-2 flex-1 rounded-full transition-colors ${
                idx <= step ? "bg-emerald-600" : "bg-slate-200"
              }`}
              aria-label={`${idx + 1}단계 보기`}
            />
          ))}
        </div>

        {/* 1단계: 퀴즈로 용돈 벌기 */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-blue-50/80 p-5 ring-1 ring-blue-200">
              <p className="text-xs font-extrabold text-blue-700">STEP 1 / 3</p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                🏀 2F 체육관 OX 아레나 · 🏫 2F 금융 교실
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                핀플레이에는 <strong>두 가지 금융 퀴즈</strong>가 준비되어 있어요!
                정답을 맞히면 시드 자금을 획득하고, 연속 정답 보너스도 받을 수 있어요.
              </p>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-blue-100">
                  <p className="text-sm font-bold text-blue-900">⭕ OX 퀴즈 광장</p>
                  <p className="mt-1 text-xs text-slate-600">
                    지도 위 O / X 발판으로 아바타를 걸어가거나 버튼으로 정답을 선택해요.
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-violet-100">
                  <p className="text-sm font-bold text-violet-900">🎓 단답 퀴즈 센터</p>
                  <p className="mt-1 text-xs text-slate-600">
                    멘토 NPC의 질문에 단답으로 답해요. 경제신문이 있으면 초성 힌트도 볼 수 있어요!
                  </p>
                </div>
              </div>
            </div>
            <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              💡 <strong>캠퍼스 이동</strong>은 방향키나 WASD, 화면 아래 방향 패드로 할 수 있어요. 지도에서 갈 곳을 눌러도 돼요. 전체 화면에서는 왼쪽 위 <strong>메뉴</strong>를 열면 원하는 구역에 바로 들어갈 수 있어요.
            </p>
          </div>
        )}

        {/* 2단계: 은행 저축 & 이자 */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-emerald-50/80 p-5 ring-1 ring-emerald-200">
              <p className="text-xs font-extrabold text-emerald-700">STEP 2 / 3</p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                🏦 유스핀 은행에 저축하고 이자 불리기
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                퀴즈를 <strong>3문항</strong> 풀 때마다 타운의 하루(Day)가 지나며
                은행 저축 잔액에 자동으로 이자가 붙어요!
              </p>
              <div className="mt-4 rounded-xl bg-white p-4 ring-1 ring-emerald-100">
                <p className="text-sm font-bold text-emerald-900">
                  현재 적용 금리: {Math.round(trackMeta.baseInterestRate * 100)}% (
                  {trackMeta.interestType === "simple" ? "스타터 단리" : "스탠다드·마스터 복리"})
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  목표 아이템이 있다면 먼저 은행에 <strong>목표 저축</strong>을
                  세우고, 수익이 생길 때마다 계획적으로 적립해 보세요!
                </p>
              </div>
            </div>
            <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              💡 <strong>꿀팁:</strong> 하루가 바뀔 때 비 오는 날 우산 구매 같은 돌발 지출이나 20% 반짝 세일 유혹이 찾아올 수 있어요!
            </p>
          </div>
        )}

        {/* 3단계: 꾸미기 vs 경제 자산 상점 & 리포트 */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-amber-50/80 p-5 ring-1 ring-amber-200">
              <p className="text-xs font-extrabold text-amber-800">STEP 3 / 3</p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                🛍️ 상점(꾸미기 vs 경제 자산) · 🏠 마이룸 · 📊 리포트
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                상점에서는 <strong>[자산 · 경제 도구]</strong>와{" "}
                <strong>[꾸미기 소비]</strong>를 꼭 구분해서 비교해 보세요!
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
                    지도 아래쪽의 캐릭터 버튼을 누르면 무료로 스타일을 바꿀 수 있어요. 수업이 끝나면 금융 리포트를 이미지로 저장할 수 있어요.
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

          {step < TOTAL_STEPS - 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => prev + 1)}
              className="rounded-xl bg-emerald-700 px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800"
            >
              다음 단계 ({step + 2}/{TOTAL_STEPS}) →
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
