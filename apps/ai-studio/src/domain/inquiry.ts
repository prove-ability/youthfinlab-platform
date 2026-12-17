import { courses, consultation } from "./courses";

export const programs = [...courses, consultation] as const;
export const budgets = [
  "미정",
  "50만원 미만",
  "50만원 이상 ~ 300만원 미만",
  "300만원 이상",
] as const;
export const limits = {
  name: 40,
  organization: 80,
  details: 1000,
  phoneNumber: 16,
};
export type TextField = keyof typeof limits;
export type Inquiry = Record<TextField, string> & {
  program: (typeof programs)[number];
  budget: (typeof budgets)[number];
  agreement: true;
};

export function normalizePhone(value: string) {
  const digits = value.replace(/[ -]/g, "");
  return /^010\d{7,8}$/.test(digits)
    ? digits.replace(/^(010)(\d{3,4})(\d{4})$/, "$1-$2-$3")
    : null;
}

function validText(value: unknown, key: TextField): value is string {
  return (
    typeof value === "string" &&
    !!value.trim() &&
    value.length <= limits[key] &&
    (key === "details" || !/[\r\n]/.test(value))
  );
}

export function parseInquiry(input: unknown): Inquiry | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const data = input as Record<string, unknown>;
  const program = programs.find((p) => p.id === data.program);
  const budget = budgets.find((b) => b === data.budget);
  const { name, organization, details, phoneNumber } = data;
  if (
    !program ||
    !budget ||
    data.agreement !== "on" ||
    !validText(name, "name") ||
    !validText(organization, "organization") ||
    !validText(details, "details") ||
    !validText(phoneNumber, "phoneNumber")
  )
    return null;
  const phone = normalizePhone(phoneNumber.trim());
  if (!phone) return null;
  return {
    program,
    budget,
    name: name.trim(),
    organization: organization.trim(),
    details: details.trim(),
    phoneNumber: phone,
    agreement: true,
  };
}
