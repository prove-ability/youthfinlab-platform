"use client";

import { useEffect, useState } from "react";
import {
  getNextQuiz,
  submitQuizAnswer,
  useNewspaperHint,
  type SubmitQuizResult,
  type TownStateDto,
} from "@/actions/game";
import {
  formatWon,
  NEWSPAPER_ITEM_ID,
  type PublicQuizDto,
} from "@repo/utils/metaverse";
import { DialogModal } from "@/components/ui/DialogModal";
import { playSoundEffect } from "@/lib/sound-fx";

interface QuizCenterModalProps {
  open: boolean;
  sfxEnabled?: boolean;
  onClose: () => void;
  state: TownStateDto;
  onStateUpdated: (nextState: TownStateDto, dayAdvance: SubmitQuizResult["dayAdvance"]) => void;
  onNewspaperCountChange?: (remaining: number) => void;
}

export function QuizCenterModal({
  open,
  sfxEnabled = true,
  onClose,
  state,
  onStateUpdated,
  onNewspaperCountChange,
}: QuizCenterModalProps) {
  const [quiz, setQuiz] = useState<PublicQuizDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitQuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const newspaperCount =
    state.ownedItems.find((i) => i.itemId === NEWSPAPER_ITEM_ID)?.quantity ?? 0;

  const loadQuiz = async (excludeId?: string) => {
    setLoading(true);
    setError(null);
    setAnswer("");
    setHint(null);
    setResult(null);
    try {
      const next = await getNextQuiz("short", excludeId);
      setQuiz(next);
    } catch {
      setError("문제를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadQuiz();
    }
  }, [open]);

  const handleUseHint = async () => {
    if (!quiz) return;
    setError(null);
    const res = await useNewspaperHint(quiz.id);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setHint(res.hintText);
    onNewspaperCountChange?.(res.remainingNewspapers);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quiz || !answer.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitQuizAnswer({
        quizId: quiz.id,
        answer,
        usedHint: Boolean(hint),
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setResult(res);
      playSoundEffect(res.isCorrect ? "quiz_correct" : "quiz_wrong", sfxEnabled);
      onStateUpdated(res.state, res.dayAdvance);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="단답 퀴즈 센터"
      subtitle="멘토 NPC의 금융 질문에 단답으로 답하고 용돈을 벌어보세요!"
      icon="🎓"
      maxWidthClass="max-w-xl"
    >
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          멘토 선생님이 문제를 준비하는 중…
        </div>
      ) : !quiz ? (
        <div className="py-10 text-center text-sm text-slate-500">
          출제할 단답형 퀴즈가 없습니다.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-semibold text-violet-700">
                단답형 퀴즈
              </span>
              {quiz.isCustom && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">
                  선생님 출제 문제
                </span>
              )}
              {quiz.alreadySolved && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                  복습 문제 (20% 보상)
                </span>
              )}
            </div>
            <span className="font-bold text-emerald-700">
              보상 {formatWon(quiz.rewardAmount)}
            </span>
          </div>

          <div className="rounded-2xl bg-violet-50/80 p-4 text-base font-bold leading-relaxed text-slate-900 ring-1 ring-violet-200/80">
            Q. {quiz.prompt}
          </div>

          {hint && (
            <div className="rounded-xl bg-teal-50 px-4 py-2.5 text-sm text-teal-900 ring-1 ring-teal-200">
              📰 <strong>경제신문 힌트:</strong>{" "}
              <span className="font-mono font-bold">{hint}</span>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="short-quiz-answer"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  정답 입력 (띄어쓰기·대소문자 상관없이 채점돼요)
                </label>
                <input
                  id="short-quiz-answer"
                  type="text"
                  autoFocus
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="정답을 입력하세요..."
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-medium focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={Boolean(hint) || newspaperCount < 1}
                  onClick={handleUseHint}
                  className="rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  📰 경제신문 초성 힌트 ({newspaperCount}장 보유)
                </button>
                <button
                  type="submit"
                  disabled={submitting || !answer.trim()}
                  className="rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  {submitting ? "채점 중..." : "정답 제출"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div
                className={`rounded-2xl p-4 ring-1 ${
                  result.isCorrect
                    ? "bg-emerald-50 text-emerald-950 ring-emerald-200"
                    : "bg-rose-50 text-rose-950 ring-rose-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-base font-extrabold">
                    {result.isCorrect ? "🎉 정답입니다!" : "💡 아쉽지만 오답이에요!"}
                  </p>
                  {result.rewardEarned > 0 && (
                    <span className="rounded-full bg-emerald-600 px-3 py-0.5 text-xs font-bold text-white">
                      +{formatWon(result.rewardEarned)}
                      {result.streakBonus > 0 ? " (연속 보너스!)" : ""}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs font-semibold">
                  정답: {result.correctAnswerDisplay}
                </p>
                <p className="mt-2 text-sm leading-relaxed opacity-90">
                  {result.explanation}
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  타운으로 돌아가기
                </button>
                <button
                  type="button"
                  onClick={() => loadQuiz(quiz.id)}
                  className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-bold text-white hover:bg-violet-700"
                >
                  다음 문제 도전 →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </DialogModal>
  );
}
