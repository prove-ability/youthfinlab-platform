"use server";

import {
  db,
  dbWithTransaction,
  classes,
  guests,
  metaverseProfiles,
} from "@repo/db";
import {
  AUDIENCE_META,
  GRADE_TRACK_META,
  sanitizeFreeAvatarEquipped,
  type EquippedCosmetics,
  type FinplayProgram,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { createSession } from "@/lib/session";

import { avatarInputSchema } from "../lib/avatar-input";
import { initialFinplayProfile } from "../lib/program-entry";

export type QRVerifyResult =
  | { success: true; classId: string; className: string; program: FinplayProgram | null }
  | {
      success: false;
      reason:
        | "invalid_token"
        | "expired_token"
        | "class_not_active"
        | "invalid_class";
    };

export async function verifyQRToken(
  token: string,
  classId: string,
): Promise<QRVerifyResult> {
  try {
    const classData = await db.query.classes.findFirst({
      where: and(
        eq(classes.id, classId),
        eq(classes.programType, "metaverse"),
      ),
      columns: {
        id: true,
        name: true,
        metaverseProgram: true,
        status: true,
        loginMethod: true,
        qrToken: true,
        qrExpiresAt: true,
      },
    });

    if (!classData) {
      return { success: false, reason: "invalid_class" };
    }

    if (!token || classData.qrToken !== token) {
      return { success: false, reason: "invalid_token" };
    }

    if (
      !classData.qrExpiresAt ||
      new Date() > new Date(classData.qrExpiresAt)
    ) {
      return { success: false, reason: "expired_token" };
    }

    if (classData.status !== "active") {
      return { success: false, reason: "class_not_active" };
    }

    if (classData.loginMethod !== "qr") {
      return { success: false, reason: "invalid_token" };
    }

    return {
      success: true,
      classId: classData.id,
      className: classData.name,
      program: classData.metaverseProgram,
    };
  } catch (error) {
    console.error("Metaverse QR token verification error:", error);
    return { success: false, reason: "invalid_token" };
  }
}

export async function createQRGuestSession(
  classId: string,
  token: string,
  nickname: string,
  gradeTrack: GradeTrack = "elementary",
  avatarColor: string = "#3b82f6",
  equipped?: EquippedCosmetics,
): Promise<{ success: boolean; error?: string }> {
  const cleanName = typeof nickname === "string" ? nickname.trim() : "";
  if (!cleanName || cleanName.length > 20) {
    return { success: false, error: "닉네임은 1~20자로 입력해 주세요." };
  }

  const avatar = avatarInputSchema.safeParse({ avatarColor, equipped });
  if (!avatar.success || !["elementary", "middle", "high"].includes(gradeTrack)) {
    return { success: false, error: "입장 정보를 다시 확인해 주세요." };
  }
  try {
    // Recheck expiry, token rotation and class status after time in the wardrobe.
    const verified = await verifyQRToken(token, classId);
    if (!verified.success) {
      return { success: false, error: "이 QR로 입장할 수 없습니다. 강사님께 최신 QR을 요청해 주세요." };
    }
    const { program } = verified;
    const initial = initialFinplayProfile(program, gradeTrack);
    const loginId = `qr_${Date.now()}_${randomUUID().slice(0, 8)}`;
    const password = randomUUID().slice(0, 12);

    const txResult = await dbWithTransaction.transaction(async (tx) => {
      const existingGuest = await tx.query.guests.findFirst({
        where: and(eq(guests.classId, classId), eq(guests.nickname, cleanName)),
        columns: { id: true },
      });

      if (existingGuest) {
        return { ok: false as const, error: "이미 사용 중인 닉네임입니다." };
      }

      const [created] = await tx
        .insert(guests)
        .values({
          name: cleanName,
          nickname: cleanName,
          loginId,
          password,
          classId,
          mobilePhone: "",
          affiliation: "QR 로그인",
          grade: program ? AUDIENCE_META[program.audience].label : GRADE_TRACK_META[gradeTrack].shortLabel,
        })
        .returning({
          id: guests.id,
          name: guests.name,
          loginId: guests.loginId,
          classId: guests.classId,
        });

      if (!created) {
        throw new Error("계정 생성에 실패했습니다.");
      }

      await tx.insert(metaverseProfiles).values({
        guestId: created.id,
        classId,
        ...initial,
        avatarColor,
        equippedJson: sanitizeFreeAvatarEquipped(avatar.data.equipped),
      });

      return { ok: true as const, guest: created };
    });

    if (!txResult.ok) {
      return { success: false, error: txResult.error };
    }

    await createSession({
      id: txResult.guest.id,
      name: txResult.guest.name,
      loginId: txResult.guest.loginId,
      classId: txResult.guest.classId,
    });

    return { success: true };
  } catch (error) {
    console.error("Metaverse QR guest creation error:", error);
    return { success: false, error: "계정 생성 중 오류가 발생했습니다." };
  }
}
