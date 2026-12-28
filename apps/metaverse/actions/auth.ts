"use server";

import {
  db,
  dbWithTransaction,
  classes,
  clients,
  managers,
  guests,
  metaverseProfiles,
} from "@repo/db";
import {
  AUDIENCE_META,
  defaultProgram,
  parseFinplayProgram,
  type FinplayAudience,
  type FinplayProgram,
  type FinplayTopic,
  GRADE_TRACK_META,
  sanitizeFreeAvatarEquipped,
  type EquippedCosmetics,
  type GradeTrack,
} from "@repo/utils/metaverse";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { headers } from "next/headers";
import { verifyCredentials } from "@/lib/auth";
import { avatarInputSchema } from "../lib/avatar-input";
import { initialFinplayProfile } from "../lib/program-entry";
import { createSession, deleteSession } from "@/lib/session";
import {
  METAVERSE_JOIN_TURNSTILE_ACTION,
  verifyTurnstileToken,
} from "@/lib/turnstile";
import { z } from "zod";

const OPEN_CLASS_CODE = "OPEN";
const SYSTEM_OWNER_ID = "00000000-0000-4000-8000-000000000001";

export type ClassPreview = {
  name: string;
  code: string;
  loginMethod: "account" | "qr";
  program: FinplayProgram | null;
};

// Only disclose the participation details. The join action checks the class again.
export async function previewFinplayClass(code: string): Promise<ClassPreview | null> {
  if (typeof code !== "string") return null;
  const normalized = code.trim().toUpperCase();
  if (!normalized || normalized === OPEN_CLASS_CODE || normalized.length > 20) return null;
  const course = await db.query.classes.findFirst({
    columns: { name: true, code: true, loginMethod: true, metaverseProgram: true },
    where: and(
      eq(classes.code, normalized),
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
  classCode: z.string().trim().max(20).optional().default(""),
});

async function ensureOpenMetaverseClass() {
  const existing = await db.query.classes.findFirst({
    columns: { id: true },
    where: and(
      eq(classes.code, OPEN_CLASS_CODE),
      eq(classes.programType, "metaverse"),
    ),
  });
  if (existing) return existing;

  return dbWithTransaction.transaction(async (tx) => {
    const again = await tx.query.classes.findFirst({
      columns: { id: true },
      where: and(
        eq(classes.code, OPEN_CLASS_CODE),
        eq(classes.programType, "metaverse"),
      ),
    });
    if (again) return again;

    const [client] = await tx
      .insert(clients)
      .values({
        name: "유스핀랩 공용 체험",
        createdBy: SYSTEM_OWNER_ID,
      })
      .returning({ id: clients.id });
    if (!client) throw new Error("공용 고객사 초기화에 실패했습니다.");

    const [manager] = await tx
      .insert(managers)
      .values({
        name: "유스핀랩 멘토",
        clientId: client.id,
        createdBy: SYSTEM_OWNER_ID,
      })
      .returning({ id: managers.id });
    if (!manager) throw new Error("공용 담당자 초기화에 실패했습니다.");

    const [created] = await tx
      .insert(classes)
      .values({
        name: "핀플레이 자유 체험반",
        code: OPEN_CLASS_CODE,
        totalDays: 1,
        currentDay: 1,
        status: "active",
        loginMethod: "qr",
        programType: "metaverse",
        difficulty: "normal",
        createdBy: SYSTEM_OWNER_ID,
        clientId: client.id,
        managerId: manager.id,
      })
      .returning({ id: classes.id });
    if (!created) throw new Error("공용 체험반 생성에 실패했습니다.");

    return created;
  });
}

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

/**
 * 자유 체험은 사용자가 고른 대상과 주제, 수업은 강사가 설정한 과정으로 시작합니다.
 */
export async function quickJoinMetaverse(input: {
  nickname: string;
  gradeTrack: GradeTrack;
  selection?: { audience: FinplayAudience; topics: FinplayTopic[] };
  classCode?: string;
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

  const { nickname, classCode, avatarColor, equipped } = parsed.data;
  const cleanEquipped = sanitizeFreeAvatarEquipped(equipped);
  const normalizedCode = classCode.toUpperCase();

  let targetClass;
  let program: FinplayProgram | null = null;
  if (!normalizedCode || normalizedCode === OPEN_CLASS_CODE) {
    if (input.selection !== undefined) {
      // Clients can select an audience and topics, never their own balance.
      const selected = parseFinplayProgram({ ...defaultProgram(), audience: input.selection?.audience, topics: input.selection?.topics });
      if (!selected) return { success: false, error: "교육 대상과 주제를 다시 선택해 주세요." };
      program = { ...defaultProgram(selected.audience), topics: selected.topics };
    }
    if (process.env.METAVERSE_OPEN_DEMO_DISABLED === "true") {
      return {
        success: false,
        error:
          "현재 자유 체험을 이용할 수 없습니다. 강사가 안내한 수업 코드를 입력해 주세요.",
      };
    }
    targetClass = await ensureOpenMetaverseClass();
  } else {
    targetClass = await db.query.classes.findFirst({
      columns: { id: true, status: true, loginMethod: true, metaverseProgram: true },
      where: and(
        eq(classes.code, normalizedCode),
        eq(classes.programType, "metaverse"),
      ),
    });
    if (!targetClass) {
      return {
        success: false,
        error: "유효하지 않은 메타버스 수업 코드입니다. 코드를 다시 확인해 주세요.",
      };
    }
    if (targetClass.status !== "active") {
      return {
        success: false,
        error: "현재 진행 중인 수업이 아닙니다. 강사님께 수업 시작을 요청해 주세요.",
      };
    }
    if (targetClass.loginMethod !== "qr") {
      return { success: false, error: "참여자 계정으로 로그인해 주세요." };
    }
    program = targetClass.metaverseProgram;
  }

  const initial = initialFinplayProfile(program, parsed.data.gradeTrack);
  const loginId = `mv_${Date.now()}_${randomUUID().slice(0, 8)}`;
  const password = randomUUID().slice(0, 12);

  const guest = await dbWithTransaction.transaction(async (tx) => {
    const [createdGuest] = await tx
      .insert(guests)
      .values({
        name: nickname,
        nickname,
        loginId,
        password,
        classId: targetClass.id,
        mobilePhone: "",
        affiliation: "메타버스 체험",
        grade: program ? AUDIENCE_META[program.audience].label : GRADE_TRACK_META[initial.gradeTrack].shortLabel,
      })
      .returning({
        id: guests.id,
        nickname: guests.nickname,
        name: guests.name,
        loginId: guests.loginId,
        classId: guests.classId,
      });

    if (!createdGuest) {
      throw new Error("참여자 계정을 생성하지 못했습니다.");
    }

    await tx.insert(metaverseProfiles).values({
      guestId: createdGuest.id,
      classId: targetClass.id,
      ...initial,
      avatarColor: avatarColor ?? "#2563EB",
      equippedJson: cleanEquipped,
    });

    return createdGuest;
  });

  await createSession({
    id: guest.id,
    name: guest.nickname || guest.name,
    loginId: guest.loginId,
    classId: guest.classId,
  });

  return { success: true };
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
  const result = await verifyCredentials(
    input.loginId.trim(),
    input.password.trim(),
    input.classCode.trim(),
  );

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
      where: and(eq(classes.id, result.user.classId), eq(classes.programType, "metaverse"), eq(classes.status, "active")),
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
