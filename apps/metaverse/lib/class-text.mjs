// Shared by the chat input and the classroom server. Normalize a copy only:
// preserve the original Korean text and emoji sequences for display.
export function chatProblem(text) {
  if (typeof text !== "string" || !text.trim()) return "메시지를 입력해 주세요.";
  if (text.length > 100) return "메시지는 100자까지 보낼 수 있어요.";
  const value = text.normalize("NFKC").replace(/\p{Cf}/gu, "").trim();
  if (!value) return "메시지를 입력해 주세요.";
  const compact = value.replace(/\s+/g, "");
  if (/[\p{L}\p{N}._+-]@[\p{L}\p{N}-]/u.test(compact)) {
    return "개인정보 보호를 위해 이메일 주소는 보낼 수 없어요.";
  }
  if (/(?:https?|ftp|mailto|tel|sms|javascript|data):|www\.|[\p{L}\p{N}][-.\p{L}\p{N}]*\.(?:[a-z]{2,}|한국)|(?:\d{1,3}\.){3}\d{1,3}/iu.test(compact)) {
    return "수업 채팅에서는 링크를 보낼 수 없어요.";
  }
  // Keep ordinary cash amounts such as 1,000,000원 valid.
  const digits = compact.replace(/[().\-‐‑–—]/g, "");
  if (/(?:^|\D)(?:\+\d{8,15}|(?:\+?82|0)(?:1[016789]|2|[3-6]\d|70)\d{7,8}|1[568]\d{6}(?!원))(?!\d)/.test(digits)) {
    return "개인정보 보호를 위해 전화번호는 보낼 수 없어요.";
  }
  return null;
}
