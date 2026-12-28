import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearEntryDraft,
  saveEntryDraft,
  takeEntryDraft,
} from "../apps/metaverse/lib/entry-recovery";

const draft = {
  inClass: false,
  classCode: "",
  nickname: "봄",
  audience: "teen",
  topic: "invest",
  legacyGrade: "middle",
  avatarColor: "#1C8254",
  customStyle: { character: "char-female-f", appearance: { face: "round" } },
} as const;

describe("핀플레이 입장 복구", () => {
  let stored: string | null;
  beforeEach(() => {
    stored = null;
    vi.stubGlobal("sessionStorage", {
      setItem: (_key: string, value: string) => { stored = value; },
      getItem: () => stored,
      removeItem: () => { stored = null; },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("허용한 항목만 한 번 넘기고 인증 정보는 제외한다", () => {
    const input = { ...draft, password: "secret", loginId: "account", token: "qr", turnstileToken: "challenge" };
    expect(saveEntryDraft("home", input)).toBe(true);
    expect(stored).not.toMatch(/password|loginId|token/i);
    expect(takeEntryDraft("home")).toEqual(draft);
    expect(takeEntryDraft("home")).toBeNull();
  });

  it("다른 수업과 오래된 입력, 맵 입장 후 남은 입력을 버린다", () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    saveEntryDraft("qr:first", draft);
    expect(takeEntryDraft("qr:second")).toBeNull();
    expect(stored).toBeNull();
    saveEntryDraft("home", draft);
    clock.mockReturnValue(100000);
    expect(takeEntryDraft("home")).toBeNull();
    saveEntryDraft("home", draft);
    clearEntryDraft();
    expect(takeEntryDraft("home")).toBeNull();
  });

  it("손상된 값과 저장소 차단이 화면을 중단시키지 않는다", () => {
    stored = "{";
    expect(takeEntryDraft("home")).toBeNull();
    expect(stored).toBeNull();
    vi.stubGlobal("sessionStorage", undefined);
    expect(saveEntryDraft("home", draft)).toBe(false);
    expect(takeEntryDraft("home")).toBeNull();
    expect(() => clearEntryDraft()).not.toThrow();
  });
});
