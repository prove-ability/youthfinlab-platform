/**
 * @file OX 및 단답형 퀴즈 채점, 정규화, 초성 힌트, 보상 계산 순수 유틸.
 */
import type { QuizType } from "./types";

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const CHOSEONG = [
  "ㄱ",
  "ㄲ",
  "ㄴ",
  "ㄷ",
  "ㄸ",
  "ㄹ",
  "ㅁ",
  "ㅂ",
  "ㅃ",
  "ㅅ",
  "ㅆ",
  "ㅇ",
  "ㅈ",
  "ㅉ",
  "ㅊ",
  "ㅋ",
  "ㅌ",
  "ㅍ",
  "ㅎ",
] as const;

/**
 * 단답형 답안 비교를 위한 정규화:
 * 공백, 문장부호, 괄호, 하이픈 제거 + 소문자 통일.
 */
export function normalizeQuizAnswer(input: string): string {
  return input
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s.,!?·~()[\]{}'"`\-_/\\:;]+/g, "");
}

/**
 * OX 또는 단답형 답안을 서버 허용 정답 목록과 대조합니다.
 */
export function gradeQuizAnswer(
  quizType: QuizType,
  submittedAnswer: string,
  acceptedAnswers: readonly string[],
): boolean {
  const normalizedSubmitted = normalizeQuizAnswer(submittedAnswer);
  if (!normalizedSubmitted || acceptedAnswers.length === 0) {
    return false;
  }

  if (quizType === "ox") {
    const oxMap: Record<string, string> = {
      o: "o",
      "○": "o",
      "⭕": "o",
      true: "o",
      yes: "o",
      x: "x",
      "×": "x",
      "❌": "x",
      false: "x",
      no: "x",
    };
    const mappedSubmitted = oxMap[normalizedSubmitted];
    if (!mappedSubmitted) return false;

    return acceptedAnswers.some(
      (ans) => oxMap[normalizeQuizAnswer(ans)] === mappedSubmitted,
    );
  }

  return acceptedAnswers.some(
    (ans) => normalizeQuizAnswer(ans) === normalizedSubmitted,
  );
}

/**
 * 단답형 정답에서 한글 초성 힌트를 자동 생성합니다.
 * 영문은 첫 글자 외 마스킹, 숫자는 마지막 자리만 마스킹합니다.
 */
export function generateInitialHint(answer: string): string {
  const trimmed = answer.trim();
  if (!trimmed) return "";

  const hasHangul = /[가-힣]/.test(trimmed);
  if (hasHangul) {
    return Array.from(trimmed)
      .map((ch) => {
        const code = ch.charCodeAt(0);
        if (code >= HANGUL_START && code <= HANGUL_END) {
          const choseongIndex = Math.floor((code - HANGUL_START) / 588);
          return CHOSEONG[choseongIndex] ?? ch;
        }
        return ch;
      })
      .join("");
  }

  // 영문/숫자 단답형
  if (trimmed.length <= 1) return "_";
  if (trimmed.length === 2) return `${trimmed[0]}_`;
  return `${trimmed[0]}${"_".repeat(trimmed.length - 2)}${trimmed[trimmed.length - 1]}`;
}

export interface QuizRewardInput {
  baseReward: number;
  isCorrect: boolean;
  previousStreak: number;
  alreadySolvedCorrectly: boolean;
}

export interface QuizRewardOutput {
  rewardEarned: number;
  nextStreak: number;
  streakBonus: number;
  isReviewReward: boolean;
}

/**
 * 정답 여부·연속 정답 스트릭·재풀이 여부에 따른 보상 계산.
 * - 오답: 현금 차감 0원, 스트릭 0으로 초기화
 * - 이미 맞춘 문제 재풀이(무한 파밍 방지): 기본 보상의 20%(최소 100원), 스트릭 유지
 * - 최초 정답: 기본 보상 + 스트릭 보너스 (2연속부터 연속당 +10%, 최대 +50%)
 */
export function calculateQuizReward(input: QuizRewardInput): QuizRewardOutput {
  const safeBase = Math.max(0, Math.round(input.baseReward));
  if (!input.isCorrect) {
    return {
      rewardEarned: 0,
      nextStreak: 0,
      streakBonus: 0,
      isReviewReward: false,
    };
  }

  if (input.alreadySolvedCorrectly) {
    const reviewReward = Math.max(100, Math.round((safeBase * 0.2) / 100) * 100);
    return {
      rewardEarned: reviewReward,
      nextStreak: input.previousStreak,
      streakBonus: 0,
      isReviewReward: true,
    };
  }

  const nextStreak = input.previousStreak + 1;
  const bonusSteps = Math.min(5, Math.max(0, nextStreak - 1));
  const rawBonus = safeBase * (bonusSteps * 0.1);
  const streakBonus = Math.round(rawBonus / 100) * 100;

  return {
    rewardEarned: safeBase + streakBonus,
    nextStreak,
    streakBonus,
    isReviewReward: false,
  };
}

/**
 * 강사가 입력한 쉼표 구분 허용 답안 문자열을 배열로 파싱합니다.
 */
export function parseAcceptedAnswersInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    const norm = normalizeQuizAnswer(trimmed);
    if (trimmed && norm && !seen.has(norm)) {
      seen.add(norm);
      result.push(trimmed);
    }
  }

  return result;
}
