"use server";

import { db, classes } from "@repo/db";
import type { EquippedCosmetics, FinplayProgram, GradeTrack } from "@repo/utils/metaverse";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { avatarInputSchema } from "../lib/avatar-input";
import { instructorClass } from "../lib/class-access";
import { createClassGuest, qrError } from "../lib/class-guest";

const classIdSchema = z.string().uuid();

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
  if (!classIdSchema.safeParse(classId).success) return { success: false, reason: "invalid_class" };
  if (typeof token !== "string" || !token) return { success: false, reason: "invalid_token" };
  try {
    const classData = await db.query.classes.findFirst({
      where: and(
        eq(classes.id, classId),
        instructorClass(),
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

    const reason = qrError(classData, token);
    if (reason) return { success: false, reason };
    return {
      success: true,
      classId: classData.id,
      className: classData.name,
      program: classData.metaverseProgram,
    };
  } catch {
    console.error("Metaverse QR token verification error");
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
  if (!classIdSchema.safeParse(classId).success || typeof token !== "string" || !token) {
    return { success: false, error: "강사님께 최신 QR을 요청해 주세요." };
  }
  try {
    return await createClassGuest({ classId, token }, {
      nickname: cleanName, gradeTrack, avatarColor, equipped: avatar.data.equipped,
    });
  } catch {
    console.error("Metaverse QR guest creation error");
    return { success: false, error: "계정 생성 중 오류가 발생했습니다." };
  }
}
