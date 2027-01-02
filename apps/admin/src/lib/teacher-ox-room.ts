import "server-only";
import type { LiveOxRequest, TeacherOxResponse } from "@repo/utils/metaverse";
import { getCloudflareContext } from "../../cloudflare-context";

type RoomNamespace = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
};

export async function requestRoomClosure(classId: string, phase: "close-ox" | "class-ended") {
  const { FINPLAY_ROOMS: rooms } = getCloudflareContext().env as { FINPLAY_ROOMS: RoomNamespace };
  const room = rooms.get(rooms.idFromName(classId));
  const response = await room.fetch(new Request("https://room/" + phase, { method: "POST" }));
  if (!response.ok) throw new Error("Finplay room closure unavailable");
  return response;
}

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
  if (!response.ok) throw new Error("Finplay room is unavailable");
  return await response.json() as TeacherOxResponse;
}
