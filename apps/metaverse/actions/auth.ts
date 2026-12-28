"use server";

import { db, classes, metaverseProfiles } from "@repo/db";
import {
  type FinplayProgram,
  sanitizeFreeAvatarEquipped,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { verifyCredentials } from "@/lib/auth";
import { createClassGuest } from "../lib/class-guest";
import { instructorCode } from "../lib/class-access";
import { avatarInputSchema } from "../lib/avatar-input";
import { initialFinplayProfile } from "../lib/program-entry";
import { createSession, deleteSession } from "@/lib/session";
import {
  METAVERSE_JOIN_TURNSTILE_ACTION,
  verifyTurnstileToken,
} from "@/lib/turnstile";
import { z } from "zod";

export type ClassPreview = {
  name: string;
  code: string;
  loginMethod: "account" | "qr";
  program: FinplayProgram | null;
};

// Only disclose the participation details. The join action checks the class again.
export async function previewFinplayClass(code: string): Promise<ClassPreview | null> {
  const parsed = instructorCode.safeParse(code);
  if (!parsed.success) return null;
  const course = await db.query.classes.findFirst({
    columns: { name: true, code: true, loginMethod: true, metaverseProgram: true },
    where: and(
      eq(classes.code, parsed.data),
      eq(classes.programType, "metaverse"),
      eq(classes.status, "active"),
    ),
  });
  if (!course) return null;
  return { name: course.name, code: course.code, loginMethod: course.loginMethod, program: course.metaverseProgram };
}

const quickJoinSchema = avatarInputSchema.extend({
  nickname: z
    .string()
    .trim()
    .min(1, "닉네임을 입력해 주세요.")
    .max(20, "닉네임은 20자 이내로 입력해 주세요."),
  gradeTrack: z.enum(["elementary", "middle", "high"]).default("elementary"),
  classCode: instructorCode,
});

async function getClientIp(): Promise<string | undefined> {
  try {
    const h = await headers();
    const cfIp = h.get("cf-connecting-ip");
    if (cfIp) return cfIp.trim();
    const xff = h.get("x-forwarded-for");
    if (xff) return xff.split(",")[0]?.trim();
  } catch {
    // 단위/통합 테스트 등 Next.js 요청 컨텍스트 외부 호출 시 무시
  }
  return undefined;
}

export async function quickJoinMetaverse(input: {
  nickname: string;
  gradeTrack: GradeTrack;
  classCode: string;
  avatarColor?: string;
  equipped?: EquippedCosmetics;
  turnstileToken?: string;
}): Promise<{ success: true } | { success: false; error: string }> {
  const parsed = quickJoinSchema.safeParse(input);
  if (!parsed.success) {
    const err = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
    return { success: false, error: err ?? "입장 정보를 확인해 주세요." };
  }

  const remoteIp = await getClientIp();
  const turnstileCheck = await verifyTurnstileToken({
    token: input.turnstileToken,
    expectedAction: METAVERSE_JOIN_TURNSTILE_ACTION,
    remoteIp,
  });
  if (!turnstileCheck.ok) {
    return { success: false, error: turnstileCheck.error };
  }

  const { nickname, classCode, gradeTrack, avatarColor, equipped } = parsed.data;
  return createClassGuest({ classCode }, {
    nickname, gradeTrack, avatarColor: avatarColor ?? "#2563EB", equipped,
  });
}

/**
 * 기존 유스핀랩 수업 계정 로그인 (account 로그인 방식 클래스용).
 */
export async function loginWithAccount(input: {
  loginId: string;
  password: string;
  classCode: string;
  gradeTrack: GradeTrack;
  avatarColor?: string;
  equipped?: EquippedCosmetics;
}): Promise<{ success: true } | { success: false; error: string }> {
  const code = instructorCode.safeParse(input?.classCode);
  if (!code.success) return { success: false, error: "강사가 안내한 수업 코드를 입력해 주세요." };
  if (typeof input.loginId !== "string" || typeof input.password !== "string" ||
      !input.loginId.trim() || !input.password.trim()) {
    return { success: false, error: "아이디와 비밀번호를 입력해 주세요." };
  }
  const result = await verifyCredentials(input.loginId.trim(), input.password.trim(), code.data);

  if (!result.success) {
    const msgMap = {
      invalid_class_code: "수업 코드를 찾을 수 없습니다.",
      class_not_active: "현재 진행 중인 수업이 아닙니다.",
      invalid_credentials: "아이디 또는 비밀번호가 올바르지 않습니다.",
    };
    return { success: false, error: msgMap[result.reason] };
  }

  if (!result.hasProfile) {
    const avatar = avatarInputSchema.safeParse(input);
    if (!avatar.success) {
      return { success: false, error: "아바타 스타일을 확인해 주세요." };
    }
    const course = await db.query.classes.findFirst({
      where: and(
        eq(classes.id, result.user.classId),
        eq(classes.code, code.data),
        eq(classes.loginMethod, "account"),
        eq(classes.programType, "metaverse"),
        eq(classes.status, "active"),
      ),
      columns: { metaverseProgram: true },
    });
    if (!course) return { success: false, error: "현재 진행 중인 수업이 아닙니다." };
    const grade = quickJoinSchema.shape.gradeTrack.safeParse(input.gradeTrack);
    if (!grade.success) return { success: false, error: "참여 정보를 확인해 주세요." };
    await db
      .insert(metaverseProfiles)
      .values({
        guestId: result.user.id,
        classId: result.user.classId,
        ...initialFinplayProfile(course.metaverseProgram, grade.data),
        avatarColor: avatar.data.avatarColor ?? "#2563EB",
        equippedJson: sanitizeFreeAvatarEquipped(avatar.data.equipped),
      })
      .onConflictDoNothing({ target: metaverseProfiles.guestId });
  }

  await createSession(result.user);
  return { success: true };
}

export async function logoutMetaverse() {
  await deleteSession();
  return { success: true };
}
