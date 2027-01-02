import "server-only";
import {
  type dbWithTransaction, guests, metaverseProfiles as profiles, metaverseItems as items,
  metaverseLedgerEntries as ledger, metaverseQuizAttempts as attempts,
} from "@repo/db";
import { settleQuiz } from "@repo/utils/metaverse";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { requestRoomClosure } from "./teacher-ox-room";

type Tx = Parameters<Parameters<typeof dbWithTransaction.transaction>[0]>[0];
const pad = z.enum(["O", "X"]);
const snapshot = z.object({
  attempts: z.array(z.object({
    id: z.string().uuid(), profileId: z.string().uuid(), quizId: z.string().uuid(),
    readyAt: z.number().int().positive(), livePad: pad.nullable(), liveAnswer: pad,
    baseReward: z.number().int().nonnegative(),
  })),
});

// Only the class owner's status transaction can request this private snapshot.
// The class row is already locked. Keep all financial writes in that transaction.
export async function finishFinplay(tx: Tx, classId: string) {
  let saved: z.infer<typeof snapshot>;
  try {
    const response = await requestRoomClosure(classId, "close-ox");
    saved = snapshot.parse(await response.json());
  } catch {
    throw new Error("OX 답안을 확인할 수 없어 수업을 종료하지 않았습니다. 잠시 후 다시 시도해 주세요.");
  }
  if (!saved.attempts.length) return;
  const profileIds = [...new Set(saved.attempts.map(a => a.profileId))];
  const quizIds = [...new Set(saved.attempts.map(a => a.quizId))];
  const members = await tx.select({
    id: profiles.id, gradeTrack: profiles.gradeTrack, cash: profiles.cash, savings: profiles.savings,
    principalDeposited: profiles.principalDeposited, virtualDay: profiles.virtualDay,
    quizzesSinceDay: profiles.quizzesSinceDay, streak: profiles.streak,
    pendingFlashSaleJson: profiles.pendingFlashSaleJson,
  }).from(profiles).innerJoin(guests, eq(guests.id, profiles.guestId))
    .where(and(eq(profiles.classId, classId), eq(guests.classId, classId), inArray(profiles.id, profileIds)))
    .orderBy(profiles.id).for("update", { of: profiles });
  if (members.length !== profileIds.length) throw new Error("OX 수업 참여자 정보를 확인해 주세요.");
  const byId = new Map(members.map(m => [m.id, m]));

  // Read after locking. A lost client acknowledgement is not a lost payment.
  const previous = await tx.select({
    id: attempts.id, profileId: attempts.profileId, quizId: attempts.quizId, correct: attempts.isCorrect,
  }).from(attempts).where(and(inArray(attempts.profileId, profileIds), inArray(attempts.quizId, quizIds)));
  const seen = new Set(previous.map(p => p.id));
  const solved = new Set(previous.filter(p => p.correct).map(p => p.profileId + ":" + p.quizId));
  const missing = saved.attempts.filter(a => !seen.has(a.id)).sort((a, b) => a.readyAt - b.readyAt);
  if (!missing.length) return;
  const owned = await tx.select({
    id: items.id, profileId: items.profileId, itemId: items.itemId, quantity: items.quantity,
  }).from(items).where(inArray(items.profileId, profileIds));
  const inventory = new Map<string, typeof owned>();
  for (const item of owned) {
    const list = inventory.get(item.profileId) ?? [];
    list.push(item);
    inventory.set(item.profileId, list);
  }
  const updated = new Set<string>();
  const consumed = new Map<string, number>();
  const results: (typeof attempts.$inferInsert)[] = [];
  const entries: (typeof ledger.$inferInsert)[] = [];
  for (const a of missing) {
    if (seen.has(a.id)) continue;
    seen.add(a.id);
    const profile = byId.get(a.profileId)!;
    const bag = inventory.get(a.profileId) ?? [];
    const key = a.profileId + ":" + a.quizId;
    const isCorrect = a.livePad === a.liveAnswer;
    const settlement = settleQuiz({
      profile, items: bag, quizType: "ox", isCorrect,
      baseReward: a.baseReward, alreadySolvedCorrectly: solved.has(key),
    });
    if (isCorrect) solved.add(key);
    Object.assign(profile, settlement.changes);
    updated.add(profile.id);
    const insurance = settlement.insurance;
    if (insurance) {
      bag.find(item => item.id === insurance.id)!.quantity = insurance.quantity;
      consumed.set(insurance.id, insurance.quantity);
    }
    results.push({
      id: a.id, profileId: a.profileId, quizId: a.quizId, submittedAnswer: a.livePad ?? "미선택",
      isCorrect, rewardEarned: settlement.rewardInfo.rewardEarned, createdAt: new Date(a.readyAt),
    });
    for (const [index, entry] of settlement.ledger.entries()) {
      entries.push({ ...entry, createdAt: new Date(a.readyAt + index) });
    }
  }
  // Keep statement count independent of class size and cap parameters per insert.
  for (let i = 0; i < results.length; i += 500) await tx.insert(attempts).values(results.slice(i, i + 500));
  for (let i = 0; i < entries.length; i += 500) await tx.insert(ledger).values(entries.slice(i, i + 500));
  const balances = members.filter(m => updated.has(m.id)).map(m => ({
    id: m.id, cash: m.cash, savings: m.savings, streak: m.streak,
    virtual_day: m.virtualDay, quizzes_since_day: m.quizzesSinceDay, sale: m.pendingFlashSaleJson,
  }));
  await tx.execute(sql`
    update metaverse_profiles as p set
      cash = v.cash, savings = v.savings, streak = v.streak, virtual_day = v.virtual_day,
      quizzes_since_day = v.quizzes_since_day, pending_flash_sale_json = v.sale, updated_at = now()
    from jsonb_to_recordset(${JSON.stringify(balances)}::jsonb)
      as v(id uuid, cash integer, savings integer, streak integer, virtual_day integer, quizzes_since_day integer, sale jsonb)
    where p.id = v.id and p.class_id = ${classId}::uuid
  `);
  for (const quantity of new Set(consumed.values())) {
    const ids = [...consumed].filter(([, count]) => count === quantity).map(([id]) => id);
    if (quantity > 0) await tx.update(items).set({ quantity }).where(inArray(items.id, ids));
    else await tx.delete(items).where(inArray(items.id, ids));
  }
}

// Cleanup is idempotent. Even if delivery fails, the committed status revokes
// all write access and the next session check sends clients to the report.
export async function notifyFinplayEnded(classId: string) {
  for (let retry = 0; retry < 2; retry++) {
    try {
      await requestRoomClosure(classId, "class-ended");
      return;
    } catch {
      if (retry) console.error("핀플레이 수업 종료 알림 전송 실패", classId);
    }
  }
}
