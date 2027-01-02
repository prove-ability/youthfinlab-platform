import "server-only";
import type { LiveOxRequest, TeacherOxResponse } from "@repo/utils/metaverse";
import { getCloudflareContext } from "../../cloudflare-context";

type RoomNamespace = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
};

// Keep the original authenticated transaction and its post-commit notification
// alive across a lost HTTP connection. Never dispatch a second settlement.
export function keepClosureAlive(completion: Promise<unknown>) {
  try {
    const { ctx } = getCloudflareContext() as { ctx?: { waitUntil(p: Promise<unknown>): void } };
    ctx?.waitUntil(completion.then(() => undefined, () => undefined));
  } catch {
    // Plain Next.js has no Worker execution context. The caller always awaits
    // completion, including its rejection, and still requires the room binding.
  }
}

export async function requestRoomClosure(classId: string, phase: "close-ox" | "class-ended") {
  const { FINPLAY_ROOMS: rooms } = getCloudflareContext().env as { FINPLAY_ROOMS: RoomNamespace };
  const room = rooms.get(rooms.idFromName(classId));
  const response = await room.fetch(new Request("https://room/" + phase, { method: "POST" }));
  if (!response.ok) throw new Error("Finplay room closure unavailable");
  return response;
}

export class RetryableOxStatusError extends Error {}

// Only called after controlLiveOx has checked the current owner and class.
// No public endpoint or instructor credential is exposed to the browser.
export async function requestTeacherOx(classId: string, request: LiveOxRequest): Promise<TeacherOxResponse> {
  const { FINPLAY_ROOMS: rooms } = getCloudflareContext().env as { FINPLAY_ROOMS: RoomNamespace };
  const room = rooms.get(rooms.idFromName(classId));
  const response = await room.fetch(new Request("https://room/teacher-ox", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  }));
  if (!response.ok) {
    if (request.action === "status" && [502, 503, 504].includes(response.status) &&
        !response.headers.has("retry-after") && !response.headers.has("cf-mitigated")) {
      throw new RetryableOxStatusError("Finplay status temporarily unavailable");
    }
    throw new Error("Finplay room is unavailable");
  }
  return await response.json() as TeacherOxResponse;
}
