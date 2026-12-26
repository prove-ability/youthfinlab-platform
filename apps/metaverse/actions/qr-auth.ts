"use server";

import {
  db,
  dbWithTransaction,
  classes,
  guests,
  metaverseProfiles,
} from "@repo/db";
import {
  GRADE_TRACK_META,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { createSession } from "@/lib/session";

export type QRVerifyResult =
  | { success: true; classId: string; className: string }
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
        status: true,
        loginMethod: true,
        qrToken: true,
        qrExpiresAt: true,
      },
    });

    if (!classData) {
      return { success: false, reason: "invalid_class" };
    }

    if (classData.qrToken !== token) {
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
    };
  } catch (error) {
    console.error("Metaverse QR token verification error:", error);
    return { success: false, reason: "invalid_token" };
  }
}

export async function createQRGuestSession(
  classId: string,
  nickname: string,
  gradeTrack: GradeTrack = "elementary",
  avatarColor: string = "#3b82f6",
): Promise<{ success: boolean; error?: string }> {
  const cleanName = nickname.trim();
  if (!cleanName || cleanName.length > 20) {
    return { success: false, error: "닉네임은 1~20자로 입력해 주세요." };
  }

  try {
    const classData = await db.query.classes.findFirst({
      where: and(
        eq(classes.id, classId),
        eq(classes.programType, "metaverse"),
      ),
      columns: {
        id: true,
        status: true,
        loginMethod: true,
      },
    });

    if (!classData) {
      return { success: false, error: "클래스를 찾을 수 없습니다." };
    }

    if (classData.status !== "active") {
      return {
        success: false,
        error: "현재 진행 중인 수업이 아닙니다. 강사님께 문의해 주세요.",
      };
    }

    if (classData.loginMethod !== "qr") {
      return { success: false, error: "QR 로그인이 허용되지 않은 수업입니다." };
    }

    const loginId = `qr_${Date.now()}_${randomUUID().slice(0, 8)}`;
    const password = randomUUID().slice(0, 12);
    const startCash = GRADE_TRACK_META[gradeTrack].startingCash;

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
          grade: GRADE_TRACK_META[gradeTrack].shortLabel,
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
        gradeTrack,
        cash: startCash,
        savings: 0,
        principalDeposited: 0,
        savingsGoalAmount: startCash * 2,
        savingsGoalLabel: "나만의 첫 목표 아이템 모으기",
        avatarColor,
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
