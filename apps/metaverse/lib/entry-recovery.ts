import {
  FINPLAY_AUDIENCES,
  FINPLAY_TOPICS,
  sanitizeFreeAvatarEquipped,
  type EquippedCosmetics,
  type FinplayAudience,
  type FinplayTopic,
  type GradeTrack,
} from "@repo/utils/metaverse";

const KEY = "finplay:entry-recovery:v1";
const MAX_AGE_MS = 90_000;

type EntryDraft = {
  inClass: boolean;
  classCode: string;
  nickname: string;
  audience: FinplayAudience;
  topic: FinplayTopic | "all";
  legacyGrade: GradeTrack;
  avatarColor: string;
  customStyle: EquippedCosmetics | null;
};

// A short-lived handoff to the next document in this tab. Never serialize a
// form, URL, server response, QR token, account credentials or Turnstile token.
export function saveEntryDraft(scope: string, draft: EntryDraft): boolean {
  try {
    const { inClass, classCode, nickname, audience, topic, legacyGrade, avatarColor, customStyle } = draft;
    sessionStorage.setItem(KEY, JSON.stringify({
      scope, savedAt: Date.now(), inClass, classCode, nickname, audience, topic,
      legacyGrade, avatarColor, customStyle: customStyle && sanitizeFreeAvatarEquipped(customStyle),
    }));
    return true;
  } catch {
    // Some embedded browsers and private tabs block session storage.
    return false;
  }
}

// A lost response can still have set a session cookie. In that case the
// server redirects straight to the campus and skips the entry component.
export function clearEntryDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage is optional.
  }
}

export function takeEntryDraft(scope: string): EntryDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const d = JSON.parse(raw) as EntryDraft & { scope: string; savedAt: number };
    const age = Date.now() - d.savedAt;
    if (
      d.scope !== scope || !Number.isFinite(age) || age < 0 || age > MAX_AGE_MS ||
      typeof d.inClass !== "boolean" ||
      typeof d.classCode !== "string" || d.classCode.length > 20 ||
      typeof d.nickname !== "string" || d.nickname.length > 20 ||
      !FINPLAY_AUDIENCES.includes(d.audience) ||
      (d.topic !== "all" && !FINPLAY_TOPICS.includes(d.topic)) ||
      !["elementary", "middle", "high"].includes(d.legacyGrade) ||
      typeof d.avatarColor !== "string" || !/^#[0-9a-f]{6}$/i.test(d.avatarColor)
    ) return null;
    const { inClass, classCode, nickname, audience, topic, legacyGrade, avatarColor } = d;
    return { inClass, classCode, nickname, audience, topic, legacyGrade, avatarColor,
      customStyle: d.customStyle ? sanitizeFreeAvatarEquipped(d.customStyle) : null };
  } catch {
    return null;
  }
}
