import { NextResponse } from "next/server";
import { and, desc, eq, gte, ne } from "drizzle-orm";
import { z } from "zod";
import { db, guests, metaverseProfiles } from "@repo/db";
import {
  TOWN_EMOTES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ClassmatePresenceDto,
  type TownEmote,
} from "@repo/utils/metaverse";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const ACTIVE_WINDOW_MS = 60_000;
const EMOTE_TTL_MS = 6_000;
const MAX_CLASSMATES = 35;

const EMOTE_SET = new Set<string>(TOWN_EMOTES);

const presencePostSchema = z.object({
  x: z.number().finite().min(0).max(WORLD_WIDTH),
  y: z.number().finite().min(0).max(WORLD_HEIGHT),
  emote: z.enum(TOWN_EMOTES).nullable().optional(),
});

function isValidEmote(value: string | null): value is TownEmote {
  return value !== null && EMOTE_SET.has(value);
}

/**
 * GET /api/presence
 * 같은 반에서 최근 60초 내 활동한 친구 아바타 위치·이모티콘을 경량 조회합니다.
 */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const nowMs = Date.now();
  const activeSince = new Date(nowMs - ACTIVE_WINDOW_MS);

  const rows = await db
    .select({
      profileId: metaverseProfiles.id,
      nickname: guests.nickname,
      name: guests.name,
      avatarColor: metaverseProfiles.avatarColor,
      equippedJson: metaverseProfiles.equippedJson,
      posX: metaverseProfiles.posX,
      posY: metaverseProfiles.posY,
      lastEmote: metaverseProfiles.lastEmote,
      lastEmoteAt: metaverseProfiles.lastEmoteAt,
    })
    .from(metaverseProfiles)
    .innerJoin(guests, eq(metaverseProfiles.guestId, guests.id))
    .where(
      and(
        eq(metaverseProfiles.classId, session.classId),
        ne(metaverseProfiles.guestId, session.id),
        gte(metaverseProfiles.lastSeenAt, activeSince),
      ),
    )
    .orderBy(desc(metaverseProfiles.lastSeenAt))
    .limit(MAX_CLASSMATES);

  const classmates: ClassmatePresenceDto[] = rows.map((row) => {
    const emoteFresh =
      row.lastEmoteAt !== null &&
      nowMs - row.lastEmoteAt.getTime() <= EMOTE_TTL_MS &&
      isValidEmote(row.lastEmote);

    return {
      profileId: row.profileId,
      nickname: row.nickname || row.name || "친구",
      avatarColor: row.avatarColor,
      equipped: row.equippedJson ?? {},
      x: Math.max(16, Math.min(WORLD_WIDTH - 16, row.posX)),
      y: Math.max(16, Math.min(WORLD_HEIGHT - 16, row.posY)),
      emote: emoteFresh ? (row.lastEmote as TownEmote) : null,
      emoteAt: emoteFresh && row.lastEmoteAt ? row.lastEmoteAt.toISOString() : null,
    };
  });

  return NextResponse.json(
    {
      classmates,
      activeCount: classmates.length + 1,
      serverTime: new Date(nowMs).toISOString(),
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}

/**
 * POST /api/presence
 * 내 아바타 좌표와 최근 이모티콘을 경량 업데이트합니다.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = presencePostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const now = new Date();
  const clampedX = Math.round(
    Math.max(16, Math.min(WORLD_WIDTH - 16, parsed.data.x)),
  );
  const clampedY = Math.round(
    Math.max(16, Math.min(WORLD_HEIGHT - 16, parsed.data.y)),
  );

  const updateValues: {
    posX: number;
    posY: number;
    lastSeenAt: Date;
    lastEmote?: string | null;
    lastEmoteAt?: Date | null;
  } = {
    posX: clampedX,
    posY: clampedY,
    lastSeenAt: now,
  };

  if (parsed.data.emote !== undefined) {
    updateValues.lastEmote = parsed.data.emote;
    updateValues.lastEmoteAt = parsed.data.emote ? now : null;
  }

  await db
    .update(metaverseProfiles)
    .set(updateValues)
    .where(eq(metaverseProfiles.guestId, session.id));

  return NextResponse.json(
    { ok: true, serverTime: now.toISOString() },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}
