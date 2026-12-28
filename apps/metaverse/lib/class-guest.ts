import "server-only";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { classes, dbWithTransaction, guests, metaverseProfiles } from "@repo/db";
import {
  AUDIENCE_META,
  GRADE_TRACK_META,
  sanitizeFreeAvatarEquipped,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { instructorClass } from "./class-access";
import { initialFinplayProfile } from "./program-entry";
import { createSession } from "@/lib/session";

type Invitation = { classCode: string } | { classId: string; token: string };
type GuestInput = {
  nickname: string;
  gradeTrack: GradeTrack;
  avatarColor: string;
  equipped?: EquippedCosmetics;
};

export function qrError(course: Pick<typeof classes.$inferSelect,
  "qrToken" | "qrExpiresAt" | "status" | "loginMethod"
>, token: string) {
  if (!token || course.qrToken !== token || course.loginMethod !== "qr") return "invalid_token";
  if (!course.qrExpiresAt || course.qrExpiresAt.getTime() <= Date.now()) return "expired_token";
  if (course.status !== "active") return "class_not_active";
  return null;
}

export async function createClassGuest(
  invitation: Invitation,
  { nickname, gradeTrack, avatarColor, equipped }: GuestInput,
) {
  const byQR = "token" in invitation;
  const result = await dbWithTransaction.transaction(async (tx) => {
    // Verify again after the wardrobe. Keep the invitation stable until both
    // writes commit, while allowing a whole classroom to join concurrently.
    const [course] = await tx.select({
      id: classes.id,
      status: classes.status,
      loginMethod: classes.loginMethod,
      metaverseProgram: classes.metaverseProgram,
      qrToken: classes.qrToken,
      qrExpiresAt: classes.qrExpiresAt,
    }).from(classes).where(and(
      instructorClass(),
      byQR ? eq(classes.id, invitation.classId) : eq(classes.code, invitation.classCode),
    )).for("share");

    if (byQR && (!course || qrError(course, invitation.token))) {
      return { success: false as const, error: "이 QR로 입장할 수 없습니다. 강사님께 최신 QR을 요청해 주세요." };
    }
    if (!course) {
      return { success: false as const, error: "수업 코드를 다시 확인해 주세요." };
    }
    if (course.status !== "active") {
      return { success: false as const, error: "현재 진행 중인 수업이 아닙니다. 강사님께 수업 시작을 요청해 주세요." };
    }
    if (course.loginMethod !== "qr") {
      return { success: false as const, error: "참여자 계정으로 로그인해 주세요." };
    }
    if (byQR) {
      const duplicate = await tx.query.guests.findFirst({
        where: and(eq(guests.classId, course.id), eq(guests.nickname, nickname)),
        columns: { id: true },
      });
      if (duplicate) return { success: false as const, error: "이미 사용 중인 닉네임입니다." };
    }

    const program = course.metaverseProgram;
    const initial = initialFinplayProfile(program, gradeTrack);
    const [guest] = await tx.insert(guests).values({
      name: nickname,
      nickname,
      loginId: `${byQR ? "qr" : "mv"}_${Date.now()}_${randomUUID().slice(0, 8)}`,
      password: randomUUID().slice(0, 12),
      classId: course.id,
      mobilePhone: "",
      affiliation: byQR ? "QR 로그인" : "수업 코드 로그인",
      grade: program ? AUDIENCE_META[program.audience].label : GRADE_TRACK_META[initial.gradeTrack].shortLabel,
    }).returning({ id: guests.id, name: guests.name, loginId: guests.loginId, classId: guests.classId });
    if (!guest) throw new Error("참여자 계정을 생성하지 못했습니다.");

    await tx.insert(metaverseProfiles).values({
      guestId: guest.id,
      classId: course.id,
      ...initial,
      avatarColor,
      equippedJson: sanitizeFreeAvatarEquipped(equipped),
    });
    return { success: true as const, guest };
  });
  if (!result.success) return result;
  await createSession(result.guest);
  return { success: true as const };
}
