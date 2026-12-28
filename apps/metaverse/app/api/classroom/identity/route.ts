import { eq } from "drizzle-orm";
import { classes, db, guests, metaverseProfiles } from "@repo/db";
import { sanitizeFreeAvatarEquipped } from "@repo/utils/metaverse";
import { getSignedSession } from "@/lib/session";
import { activeClassMember } from "../../../../lib/class-access";

export const dynamic = "force-dynamic";

// Only the Worker calls this route. Resolve every field from the signed session
// and current roster, never from an invitation code or WebSocket payload.
export async function GET() {
  const session = await getSignedSession();
  if (!session) return new Response(null, { status: 401 });
  const [member] = await db.select({
    classId: classes.id,
    profileId: metaverseProfiles.id,
    nickname: guests.nickname,
    avatarColor: metaverseProfiles.avatarColor,
    equipped: metaverseProfiles.equippedJson,
    x: metaverseProfiles.posX,
    y: metaverseProfiles.posY,
  }).from(metaverseProfiles)
    .innerJoin(guests, eq(guests.id, metaverseProfiles.guestId))
    .innerJoin(classes, eq(classes.id, metaverseProfiles.classId))
    .where(activeClassMember(session)).limit(1);
  if (!member) return new Response(null, { status: 403 });
  return Response.json({
    ...member, nickname: member.nickname?.trim() ?? "",
    equipped: sanitizeFreeAvatarEquipped(member.equipped ?? {}),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
