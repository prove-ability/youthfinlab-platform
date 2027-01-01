"use server";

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
  return {
    success: true,
    state: { phase: "idle", version: "idle", serverNow: 0, connected: 0 },
  };
}
