import { station } from "./yeouido";
import {
  AUDIENCE_META,
  GRADE_TRACK_META,
  MAX_SAVINGS_GOAL,
  type FinplayProgram,
  type GradeTrack,
} from "@repo/utils/metaverse";

// Only pass a server-resolved class program or a normalized free-play selection.
export function initialFinplayProfile(program: FinplayProgram | null, legacyTrack: GradeTrack) {
  const gradeTrack = program ? AUDIENCE_META[program.audience].gradeTrack : legacyTrack;
  const cash = program?.startingCash ?? GRADE_TRACK_META[gradeTrack].startingCash;
  return {
    metaverseProgram: program,
    ...(program?.mapTheme === "yeouido" ? { posX: station.x, posY: station.y } : {}),
    gradeTrack,
    cash,
    savings: 0,
    principalDeposited: 0,
    savingsGoalAmount: Math.min(cash * 2, MAX_SAVINGS_GOAL),
    savingsGoalLabel: program?.audience === "adult" ? "생활비 비상자금 마련" : "나만의 첫 목표 아이템 모으기",
  };
}
