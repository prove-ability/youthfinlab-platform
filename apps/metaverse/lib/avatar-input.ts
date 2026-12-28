import { sanitizeAvatarAppearance } from "@repo/utils/metaverse";
import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

// 입장과 옷장 저장 모두 같은 필드를 받습니다. 카탈로그 검증은 공통 함수가 담당합니다.
const appearance = z
  .object({
    gender: z.string(),
    age: z.string(),
    face: z.string(),
    hair: z.string(),
    hairColor: hexColor,
    skin: hexColor,
    eyes: z.string(),
    eyeColor: hexColor,
    costume: z.string(),
  })
  .partial()
  .transform((input, ctx) => {
    const clean = sanitizeAvatarAppearance(input);
    // 선택한 값이 잘못된 경우 기존 코디를 부분적으로 덮어쓰지 않습니다.
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined && (!clean || !Object.hasOwn(clean, key))) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: "선택할 수 없는 아바타 스타일입니다.",
        });
        return z.NEVER;
      }
    }
    return clean;
  });

export const avatarInputSchema = z.object({
  avatarColor: hexColor.optional(),
  equipped: z
    .object({
      character: z.string(),
      appearance,
      hair: z.string(),
      hairColor: hexColor,
      hat: z.string(),
      eyewear: z.string(),
      outfit: z.string(),
      pet: z.string(),
    })
    .partial()
    .optional(),
});
