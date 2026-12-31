"use server";

// The hydration fixture must never load a real class or send room commands.
export async function getMetaverseLiveSummary(id: string) {
  return {
    classData: { id, code: "OX1234", name: "핀플레이", metaverseProgram: null },
    participantCount: 0,
    avgTotalAssets: 0,
    avgSavingsRate: 0,
    avgQuizAccuracy: 0,
    personaDistribution: [],
    students: [],
  };
}

export async function controlLiveOx(_id: string, _action: string, _version?: string) {
  return {
    success: true,
    state: { phase: "idle", version: "idle", serverNow: 0, connected: 0 },
  };
}
