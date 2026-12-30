import type { GradeTrack, QuizCategory } from "./types";

export const FINPLAY_AUDIENCES = ["adult", "teen", "elementary"] as const;
export const FINPLAY_TOPICS = ["spend", "save", "invest", "protect"] as const;
export const FINPLAY_MAP_THEMES = ["campus", "yeouido"] as const;
export const MAX_SAVINGS_GOAL = 10_000_000;
export type FinplayAudience = (typeof FINPLAY_AUDIENCES)[number];
export type FinplayTopic = (typeof FINPLAY_TOPICS)[number];
export type FinplayMapTheme = (typeof FINPLAY_MAP_THEMES)[number];

export interface FinplayProgram {
  audience: FinplayAudience;
  topics: FinplayTopic[];
  startingCash: number;
  durationMinutes: number;
  mapTheme?: FinplayMapTheme;
}

export const MAP_THEME_META = {
  campus: { label: "핀플레이 캠퍼스" },
  yeouido: { label: "여의도 금융지구" },
} as const satisfies Record<FinplayMapTheme, { label: string }>;

// Existing classes and profile snapshots predate the map picker.
export function finplayMapTheme(program: FinplayProgram | null | undefined): FinplayMapTheme {
  return program?.mapTheme === "yeouido" ? "yeouido" : "campus";
}

// Keep the three existing database keys for the economy and quiz difficulty.
// The topic is independent of this key. A null program denotes a legacy profile.
export const AUDIENCE_META = {
  adult: { label: "성인", description: "직장인·대학생·일반인", startingCash: 3_000_000, gradeTrack: "high" },
  teen: { label: "중·고등", description: "중학생·고등학생", startingCash: 300_000, gradeTrack: "middle" },
  elementary: { label: "초등", description: "초등학생", startingCash: 100_000, gradeTrack: "elementary" },
} as const satisfies Record<FinplayAudience, {
  label: string; description: string; startingCash: number; gradeTrack: GradeTrack;
}>;

export const TOPIC_META = {
  spend: { label: "돈 쓰기", category: "spending" },
  save: { label: "돈 모으기", category: "saving" },
  invest: { label: "돈 불리기", category: "investing" },
  protect: { label: "돈 지키기", category: "credit" },
} as const satisfies Record<FinplayTopic, { label: string; category: QuizCategory }>;

const subtitles: Record<FinplayAudience, Record<FinplayTopic, string>> = {
  adult: { spend: "소비·지출 관리", save: "저축·재무 목표 설계", invest: "투자·포트폴리오 운용", protect: "신용·금융 리스크 관리" },
  teen: { spend: "소비와 기회비용", save: "예적금과 복리", invest: "모의투자와 수익률", protect: "신용관리와 금융사기 예방" },
  elementary: { spend: "똑똑한 용돈 쓰기", save: "목표를 위한 저축", invest: "기업과 투자 알아보기", protect: "금융사기 예방하기" },
};

export function topicSubtitle(audience: FinplayAudience, topic: FinplayTopic) {
  return subtitles[audience][topic];
}

export function programTitle(program: FinplayProgram) {
  return program.topics.length === FINPLAY_TOPICS.length
    ? "전체 주제 통합 체험"
    : program.topics.map((topic) => TOPIC_META[topic].label).join(" · ");
}

export function defaultProgram(audience: FinplayAudience = "adult"): FinplayProgram {
  return { audience, topics: [...FINPLAY_TOPICS], startingCash: AUDIENCE_META[audience].startingCash, durationMinutes: 60, mapTheme: "campus" };
}

export function parseFinplayProgram(input: unknown): FinplayProgram | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { audience, topics, startingCash, durationMinutes, mapTheme } = input as Partial<FinplayProgram>;
  if (!audience || !FINPLAY_AUDIENCES.includes(audience) || !Array.isArray(topics) ||
      (mapTheme !== undefined && !FINPLAY_MAP_THEMES.includes(mapTheme)) ||
      topics.length < 1 || topics.length > FINPLAY_TOPICS.length ||
      typeof startingCash !== "number" || !Number.isInteger(startingCash) ||
      startingCash < 10_000 || startingCash > 10_000_000 || startingCash % 10_000 !== 0 ||
      typeof durationMinutes !== "number" || !Number.isInteger(durationMinutes) ||
      durationMinutes < 10 || durationMinutes > 480) return null;
  const selected = FINPLAY_TOPICS.filter((topic) => topics.includes(topic));
  if (selected.length !== topics.length) return null;
  return { audience, topics: selected, startingCash, durationMinutes, ...(mapTheme && { mapTheme }) };
}

export function programCategories(program: FinplayProgram): QuizCategory[] {
  const categories: QuizCategory[] = program.topics.map((topic) => TOPIC_META[topic].category);
  if (program.topics.includes("spend")) categories.push("allowance");
  return categories;
}
