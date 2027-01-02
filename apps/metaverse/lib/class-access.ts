import "server-only";
import { classes, db, guests, metaverseProfiles } from "@repo/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { MetaverseSessionUser } from "./auth";

// Historical public profiles remain in the database, but their class cannot be joined.
const retiredCode = "OPEN";
const codeMessage = "강사가 안내한 수업 코드를 입력해 주세요.";
export const instructorCode = z.string({ required_error: codeMessage })
  .trim().toUpperCase().min(1, codeMessage).max(20, codeMessage)
  .refine((code) => code !== retiredCode, codeMessage);

export function instructorClass() {
  return and(
    eq(classes.programType, "metaverse"),
    sql`upper(trim(${classes.code})) not in ('', ${retiredCode})`,
  );
}

// Caller joins the guest and profile to the class. A signed cookie is only a
// reference to this membership, never proof that access is still active.
function rosterMember(user: MetaverseSessionUser) {
  return and(
    instructorClass(),
    eq(classes.id, user.classId),
    eq(guests.id, user.id),
    eq(guests.classId, user.classId),
    eq(metaverseProfiles.guestId, user.id),
    eq(metaverseProfiles.classId, user.classId),
  );
}

export function activeClassMember(user: MetaverseSessionUser) {
  return and(rosterMember(user), eq(classes.status, "active"));
}

function pageMember(user: MetaverseSessionUser) {
  return and(rosterMember(user), inArray(classes.status, ["active", "ended"]));
}

export function membershipQuery(user: MetaverseSessionUser, includeReport = false) {
  return db.select({ id: metaverseProfiles.id }).from(metaverseProfiles)
    .innerJoin(guests, eq(guests.id, metaverseProfiles.guestId))
    .innerJoin(classes, eq(classes.id, metaverseProfiles.classId))
    .where(includeReport ? pageMember(user) : activeClassMember(user)).limit(1);
}

export function townMemberQuery(user: MetaverseSessionUser, includeReport = false) {
  return db.select({
    profile: metaverseProfiles,
    nickname: guests.nickname,
    classMeta: { name: classes.name, code: classes.code, status: classes.status },
  }).from(metaverseProfiles)
    .innerJoin(guests, eq(guests.id, metaverseProfiles.guestId))
    .innerJoin(classes, eq(classes.id, metaverseProfiles.classId))
    .where(includeReport ? pageMember(user) : activeClassMember(user)).limit(1);
}

export function quizMemberQuery(user: MetaverseSessionUser) {
  return db.select({
    id: metaverseProfiles.id,
    classId: metaverseProfiles.classId,
    gradeTrack: metaverseProfiles.gradeTrack,
    metaverseProgram: metaverseProfiles.metaverseProgram,
    classOwnerId: classes.createdBy,
  }).from(metaverseProfiles)
    .innerJoin(guests, eq(guests.id, metaverseProfiles.guestId))
    .innerJoin(classes, eq(classes.id, metaverseProfiles.classId))
    .where(activeClassMember(user)).limit(1);
}
