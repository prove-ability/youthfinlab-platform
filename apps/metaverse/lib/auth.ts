import { db, guests, classes, metaverseProfiles } from "@repo/db";
import { eq, and } from "drizzle-orm";

export interface MetaverseSessionUser {
  id: string;
  name: string;
  loginId: string;
  classId: string;
}

export type VerifyResult =
  | { success: true; user: MetaverseSessionUser; hasProfile: boolean }
  | {
      success: false;
      reason: "invalid_credentials" | "class_not_active" | "invalid_class_code";
    };

export async function verifyCredentials(
  loginId: string,
  password: string,
  classCode: string,
): Promise<VerifyResult> {
  try {
    // Keep the class row even if credentials fail so the caller can distinguish
    // invalid codes, inactive classes and invalid accounts in one round trip.
    const [classData] = await db
      .select({
        id: classes.id,
        status: classes.status,
        user: {
          id: guests.id,
          name: guests.name,
          nickname: guests.nickname,
          loginId: guests.loginId,
        },
        profileClassId: metaverseProfiles.classId,
      })
      .from(classes)
      .leftJoin(
        guests,
        and(
          eq(classes.status, "active"),
          eq(guests.classId, classes.id),
          eq(guests.loginId, loginId),
          eq(guests.password, password),
        ),
      )
      .leftJoin(metaverseProfiles, eq(metaverseProfiles.guestId, guests.id))
      .where(
        and(
          eq(classes.code, classCode.trim().toUpperCase()),
          eq(classes.programType, "metaverse"),
          eq(classes.loginMethod, "account"),
        ),
      )
      .limit(1);

    if (!classData) {
      return { success: false, reason: "invalid_class_code" };
    }

    if (classData.status !== "active") {
      return { success: false, reason: "class_not_active" };
    }

    const { user, profileClassId } = classData;
    if (!user || (profileClassId !== null && profileClassId !== classData.id)) {
      return { success: false, reason: "invalid_credentials" };
    }

    return {
      success: true,
      hasProfile: profileClassId !== null,
      user: {
        id: user.id,
        name: user.nickname || user.name,
        loginId: user.loginId,
        classId: classData.id,
      },
    };
  } catch {
    // Drizzle errors may include the bound login ID and password.
    console.error("Metaverse login verification error");
    return { success: false, reason: "invalid_credentials" };
  }
}
