import { AUDIENCE_META, formatWon, programTitle, type FinplayProgram } from "@repo/utils/metaverse";

export function finplaySummary(program: FinplayProgram) {
  return [
    AUDIENCE_META[program.audience].label,
    programTitle(program),
    `${program.durationMinutes}분`,
    `시작 자금 ${formatWon(program.startingCash)}`,
  ].join(" · ");
}
