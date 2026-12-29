"use client";

import { useEffect, useState } from "react";
import {
  getNextQuiz,
  submitQuizAnswer,
  useNewspaperHint as requestNewspaperHint,
  type SubmitQuizResult,
  type TownStateDto,
} from "@/actions/game";
import { formatWon, NEWSPAPER_ITEM_ID, type PublicQuizDto } from "@repo/utils/metaverse";
import { GraduationCap, Newspaper, ArrowRight } from "lucide-react";
import styles from "./Activity.module.css";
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

  const newspaperCount = state.ownedItems.find((i) => i.itemId === NEWSPAPER_ITEM_ID)?.quantity ?? 0;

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
    const res = await requestNewspaperHint(quiz.id);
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
      subtitle="금융 질문에 단답으로 답하고 퀴즈 보상을 받으세요."
      icon={<GraduationCap size={20} />}
      maxWidthClass="max-w-xl"
    >
      {loading ? (
        <div role="status" className="py-12 text-center text-sm text-[var(--hint)]">
          문제를 준비하고 있습니다…
        </div>
      ) : !quiz ? (
        <div className="py-10 text-center text-sm text-[var(--hint)]">출제할 단답형 퀴즈가 없습니다.</div>
      ) : (
        <div className={styles.stack}>
          <div className={styles.row}>
            <p className={styles.hint}>
              단답형 퀴즈
              {quiz.isCustom && " · 강사 출제 문제"}
              {quiz.alreadySolved && " · 복습 문제 (20% 보상)"}
            </p>
            <strong className={styles.gain}>보상 {formatWon(quiz.rewardAmount)}</strong>
          </div>

          <h2 className="text-xl font-bold leading-relaxed tracking-tight">
            <span className={styles.gain}>Q.</span> {quiz.prompt}
          </h2>
          {hint && (
            <div role="status" className={styles.notice}>
              경제신문 힌트 <strong className="ml-2 tracking-widest">{hint}</strong>
            </div>
          )}
          {error && (
            <div role="alert" className={styles.error}>
              {error}
            </div>
          )}

          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <label className={styles.field} htmlFor="short-quiz-answer">
                정답 입력 (띄어쓰기·대소문자 상관없이 채점돼요)
                <input
                  id="short-quiz-answer"
                  type="text"
                  autoFocus
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="정답을 입력하세요"
                />
              </label>
              <div className={styles.actions}>
                <button
                  type="button"
                  disabled={Boolean(hint) || newspaperCount < 1}
                  onClick={handleUseHint}
                  className={styles.secondary}
                >
                  <Newspaper size={16} aria-hidden="true" />
                  경제신문 초성 힌트 ({newspaperCount}장 보유)
                </button>
                <button type="submit" disabled={submitting || !answer.trim()} className={styles.primary}>
                  {submitting ? "채점 중..." : "정답 제출"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div role="status" className={result.isCorrect ? styles.notice : styles.error}>
                <div className={styles.row}>
                  <strong className="text-lg">
                    {result.isCorrect ? "정답입니다!" : "아쉽지만 오답이에요!"}
                  </strong>
                  {result.rewardEarned > 0 && (
                    <strong className={styles.gain}>
                      +{formatWon(result.rewardEarned)}
                      {result.streakBonus > 0 ? " (연속 보너스!)" : ""}
                    </strong>
                  )}
                </div>
                <p className="mt-1 font-semibold">정답은 {result.correctAnswerDisplay}</p>
                <p className="mt-2 leading-relaxed">{result.explanation}</p>
              </div>

              <div className={styles.actions}>
                <button type="button" onClick={onClose} className={styles.secondary}>
                  타운으로 돌아가기
                </button>
                <button type="button" onClick={() => loadQuiz(quiz.id)} className={styles.primary}>
                  다음 문제 도전 <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </DialogModal>
  );
}
