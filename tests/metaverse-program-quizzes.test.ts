import { describe, expect, it } from "vitest";
import {
  AUDIENCE_META,
  FINPLAY_AUDIENCES,
  FINPLAY_TOPICS,
  TOPIC_META,
} from "../packages/utils/src/metaverse/program";
import { PROGRAM_QUIZZES } from "../packages/utils/src/metaverse/program-quizzes";
import {
  generateInitialHint,
  gradeQuizAnswer,
  normalizeQuizAnswer,
} from "../packages/utils/src/metaverse/quiz-grading";
import { SEED_METAVERSE_QUIZZES } from "../packages/utils/src/metaverse/seed-quizzes";

describe("Finplay program questions", () => {
  for (const audience of FINPLAY_AUDIENCES) {
    it.each(FINPLAY_TOPICS)(
      `${audience} has both O and X and at least two short answers in %s`,
      (topic) => {
        const grade = AUDIENCE_META[audience].gradeTrack;
        const category = TOPIC_META[topic].category;
        const pool = PROGRAM_QUIZZES.filter(
          (q) => q.gradeTrack === grade && q.category === category,
        );
        const ox = pool.filter((q) => q.quizType === "ox");
        expect(new Set(ox.map((q) => q.acceptedAnswers[0]))).toEqual(
          new Set(["O", "X"]),
        );
        expect(
          pool.filter((q) => q.quizType === "short").length,
        ).toBeGreaterThanOrEqual(2);
      },
    );
  }

  it("keeps stable, distinct IDs and prompts separate from the legacy pool", () => {
    const slugs = new Set(SEED_METAVERSE_QUIZZES.map((q) => q.slug));
    const prompts = new Set(SEED_METAVERSE_QUIZZES.map((q) => q.prompt));
    for (const q of PROGRAM_QUIZZES) {
      expect(q.slug).toMatch(/^fp2-[a-z]+-[a-z]+-[a-z-]+$/);
      expect(slugs.has(q.slug), q.slug).toBe(false);
      expect(prompts.has(q.prompt), q.prompt).toBe(false);
      slugs.add(q.slug);
      prompts.add(q.prompt);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
      expect(q.rewardAmount).toBeGreaterThan(0);
    }
  });

  it("accepts all intended answers and gives distinct, non-revealing hints", () => {
    const answers = new Set<string>();
    const hints = new Set<string>();
    for (const q of PROGRAM_QUIZZES) {
      expect(hints.has(q.hintText), q.slug).toBe(false);
      hints.add(q.hintText);
      expect(q.hintText.trim().length).toBeGreaterThan(0);
      expect(gradeQuizAnswer(q.quizType, " ", q.acceptedAnswers)).toBe(false);
      for (const answer of q.acceptedAnswers) {
        expect(
          gradeQuizAnswer(q.quizType, answer, q.acceptedAnswers),
          q.slug,
        ).toBe(true);
        if (q.quizType === "short") {
          const key = normalizeQuizAnswer(answer);
          expect(answers.has(key), answer).toBe(false);
          answers.add(key);
        }
      }
      if (q.quizType === "short") {
        const first = q.acceptedAnswers[0]!;
        expect(q.hintText).toBe(generateInitialHint(first));
        expect(q.hintText).not.toBe(first);
        expect(normalizeQuizAnswer(q.prompt), q.slug).not.toContain(
          normalizeQuizAnswer(first),
        );
      } else {
        const opposite = q.acceptedAnswers[0] === "O" ? "X" : "O";
        expect(gradeQuizAnswer("ox", opposite, q.acceptedAnswers), q.slug).toBe(
          false,
        );
      }
    }
  });
});
