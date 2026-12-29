import {
  AUDIENCE_META,
  MAP_THEME_META,
  finplayMapTheme,
  formatWon,
  programTitle,
  type FinplayProgram,
} from "@repo/utils/metaverse";

export function finplaySummary(
  program: FinplayProgram | null,
  { showBudget = true } = {},
) {
  const map = MAP_THEME_META[finplayMapTheme(program)].label;
  if (!program) return map;
  return [
    map,
    AUDIENCE_META[program.audience].label,
    programTitle(program),
    `${program.durationMinutes}분`,
    ...(showBudget ? [`시작 자금 ${formatWon(program.startingCash)}`] : []),
  ].join(" · ");
}
