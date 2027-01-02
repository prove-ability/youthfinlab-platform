"use server";

import { headers } from "next/headers";

// The hydration fixture must never load a real class or send room commands.
export async function getMetaverseLiveSummary(id: string) {
  const students = Array.from({ length: id === "hundred" ? 100 : 0 }, (_, i) => ({
    profileId: String(i),
    nickname: `참여자 ${i + 1}`,
    programLabel: "캠퍼스",
    virtualDay: 1,
    report: {
      personaBadge: "🌱",
      personaTitle: "계획가",
      totalAssets: 1000,
      savingsRate: 0,
      totalQuizAttempts: 6,
      correctQuizCount: 3,
    },
  }));
  return {
    classData: { id, code: "OX1234", name: "핀플레이", metaverseProgram: null },
    participantCount: students.length,
    avgTotalAssets: students.length ? 1000 : 0,
    avgSavingsRate: 0,
    avgQuizAccuracy: students.length ? 50 : 0,
    personaDistribution: [],
    students,
  };
}

export async function controlLiveOx(_id: string, _action: string, _version?: string) {
  const phase = (await headers()).get("x-test-ox-phase");
  if (phase === "unavailable" && _action === "status") {
    return { success: false, message: "실시간 OX 일시 중단", retryable: true };
  }
  if (phase === "playing" || phase === "result") {
    return {
      success: true,
      state: {
        phase, version: "round-1", number: 1, quizId: "fixture",
        connected: 100, participants: 100, answered: 93,
        startsAt: 0, endsAt: 20_000, serverNow: phase === "playing" ? 19_500 : 20_500,
        prompt: "이 문항의 정답은 X입니다.",
        result: phase === "result"
          ? { O: 63, X: 30, missed: 7, correct: 30, answer: "X", explanation: "검수용 해설" }
          : null,
      },
    };
  }
  return {
    success: true,
    state: { phase: "idle", version: "idle", serverNow: 0, connected: 0 },
  };
}
