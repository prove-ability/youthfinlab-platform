"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Button from "@/components/ui/Button";
import { attribution, track } from "@/lib/analytics";
import { useRef, useState } from "react";
import FormField from "@/components/form/FormField";
import RadioGroup from "@/components/form/RadioGroup";
import { formatPhoneNumber } from "@/utils/format";

const formSchema = z.object({
  name: z.string().min(1, "성함을 입력해주세요"),
  organization: z.string().min(1, "기관명을 입력해주세요"),
  phoneNumber: z
    .string()
    .min(1, "연락처를 입력해주세요")
    .transform((val) => val.replace(/[^0-9-]/g, ""))
    .refine((val) => /^010-\d{3,4}-\d{4}$/.test(val), {
      message: "올바른 연락처 형식이 아닙니다",
    }),
  budget: z.enum(
    ["50만원 미만", "50만원 이상 ~ 300만원 미만", "300만원 이상"],
    {
      errorMap: () => ({ message: "교육 예산을 선택해주세요" }),
    }
  ),
  target: z.enum(
    ["청소년/학교/센터", "청년/사회초년생/대학생", "일반/기관/기업"],
    {
      errorMap: () => ({ message: "교육 대상을 선택해주세요" }),
    }
  ),
  details: z.string().min(1, "상세 내용을 입력해주세요"),
  agreement: z.boolean().refine((val) => val === true, {
    message: "개인정보 수집/이용 동의는 필수입니다",
  }),
});

type FormValues = z.infer<typeof formSchema>;

const EDUCATION_BUDGETS = [
  "50만원 미만",
  "50만원 이상 ~ 300만원 미만",
  "300만원 이상",
];
const EDUCATION_TARGETS = [
  "청소년/학교/센터",
  "청년/사회초년생/대학생",
  "일반/기관/기업",
];

export default function EducationInquiry() {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      organization: "",
      phoneNumber: "",
      budget: undefined,
      target: undefined,
      details: "",
      agreement: false,
    },
  });

  const preview = process.env.NEXT_PUBLIC_CF_PREVIEW === "1";
  const [isSubmitting, setIsSubmitting] = useState(false);

  const started = useRef(false);
  const locked = useRef(false);
  const [sent, setSent] = useState(false);
  const onSubmit = async (data: FormValues) => {
    if (preview || locked.current) return;
    locked.current = true;
    setIsSubmitting(true);
    track("inquiry_submit");

    try {
      const response = await fetch("/api/education-inquiry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...data, visit: attribution() }),
      });

      if (!response.ok || (await response.json()).success !== true) {
        throw new Error("문의 전송에 실패했습니다.");
      }

      setSent(true);
      track("generate_lead");
      alert("문의가 성공적으로 전송되었습니다.");
    } catch {
      locked.current = false;
      track("inquiry_error");
      alert("문의 전송 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="bg-background pt-24 text-foreground">
      <div className="container mx-auto px-6 py-12">
        <div className="mx-auto max-w-5xl">
          <header className="pb-8">
            <h1 className="mb-3 text-[clamp(2.5rem,1.5rem+4vw,5rem)] font-bold tracking-tight">
              교육 문의하기
            </h1>
            <p className="text-muted-foreground">
              {preview
                ? "미리보기 페이지입니다. 실제 문의는 유스핀랩 공식 홈페이지에서 접수해 주세요."
                : "금융역량을 강화하는 최고의 파트너"}
            </p>
          </header>
          <form
            onInput={() => {
              if (!started.current) {
                started.current = true;
                track("inquiry_start");
              }
              if (sent) {
                setSent(false);
                locked.current = false;
              }
            }}
            onSubmit={handleSubmit(onSubmit, () =>
              track("inquiry_validation_error")
            )}
            noValidate
            className="divide-y divide-border border-t border-border"
          >
            <section
              className="grid gap-6 py-8 md:grid-cols-[1fr_2fr] md:gap-16 md:py-10"
              aria-labelledby="contact-heading"
            >
              <h2
                id="contact-heading"
                className="text-xl font-semibold tracking-tight"
              >
                담당자 정보
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField label="이름" name="name" required errors={errors}>
                  <input
                    id="name"
                    autoComplete="name"
                    required
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? "name-error" : undefined}
                    {...register("name")}
                    type="text"
                    className="w-full min-h-12 rounded-md border border-border-strong bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-primary"
                  />
                </FormField>
                <FormField
                  label="기관명"
                  name="organization"
                  required
                  errors={errors}
                >
                  <input
                    id="organization"
                    autoComplete="organization"
                    required
                    aria-invalid={Boolean(errors.organization)}
                    aria-describedby={
                      errors.organization ? "organization-error" : undefined
                    }
                    {...register("organization")}
                    type="text"
                    className="w-full min-h-12 rounded-md border border-border-strong bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-primary"
                  />
                </FormField>
                <FormField
                  label="연락처"
                  name="phoneNumber"
                  required
                  errors={errors}
                >
                  <input
                    id="phoneNumber"
                    autoComplete="tel-national"
                    required
                    aria-invalid={Boolean(errors.phoneNumber)}
                    aria-describedby={
                      errors.phoneNumber ? "phoneNumber-error" : undefined
                    }
                    {...register("phoneNumber", {
                      onChange: (e) => {
                        const formattedNumber = formatPhoneNumber(
                          e.target.value
                        );
                        setValue("phoneNumber", formattedNumber, {
                          shouldValidate: true,
                        });
                      },
                    })}
                    type="tel"
                    placeholder="010-0000-0000"
                    maxLength={13}
                    className="w-full min-h-12 rounded-md border border-border-strong bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-primary"
                  />
                </FormField>
              </div>
            </section>
            <section
              className="grid gap-6 py-8 md:grid-cols-[1fr_2fr] md:gap-16 md:py-10"
              aria-labelledby="program-heading"
            >
              <div>
                <h2
                  id="program-heading"
                  className="text-xl font-semibold tracking-tight"
                >
                  교육 프로그램
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  세심한 사전 협의를 통해 꼭 맞는 프로그램을 제공합니다.
                  체계적이고 실질적인 금융 역량을 통해 지속 가능한 성장을
                  약속합니다.
                </p>
              </div>
              <div className="min-w-0 space-y-7">
                <FormField
                  label="교육 예산"
                  variant="group"
                  name="budget"
                  required
                  errors={errors}
                >
                  <RadioGroup
                    options={EDUCATION_BUDGETS}
                    name="budget"
                    register={register}
                  />
                </FormField>
                <FormField
                  label="교육 대상"
                  variant="group"
                  name="target"
                  required
                  errors={errors}
                >
                  <RadioGroup
                    options={EDUCATION_TARGETS}
                    name="target"
                    register={register}
                  />
                </FormField>
                <FormField
                  label="상세 내용"
                  name="details"
                  required
                  errors={errors}
                >
                  <textarea
                    id="details"
                    required
                    aria-invalid={Boolean(errors.details)}
                    aria-describedby={
                      errors.details ? "details-error" : undefined
                    }
                    {...register("details")}
                    placeholder={`- 교육장소:\n- 교육일/시간:\n- 교육주제:`}
                    rows={6}
                    className="w-full min-h-12 rounded-md border border-border-strong bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-primary resize-y"
                  />
                </FormField>
              </div>
            </section>
            <div className="grid gap-3 py-6 sm:flex sm:items-center sm:justify-between">
              <FormField
                label="개인정보 수집 및 이용 동의"
                name="agreement"
                variant="checkbox"
                required
                errors={errors}
              >
                <input
                  id="agreement"
                  required
                  aria-invalid={Boolean(errors.agreement)}
                  aria-describedby={
                    errors.agreement ? "agreement-error" : undefined
                  }
                  {...register("agreement")}
                  type="checkbox"
                  className="h-5 w-5 shrink-0 cursor-pointer accent-primary"
                />
              </FormField>
              <Button
                type="submit"
                disabled={preview || sent || isSubmitting}
                isLoading={isSubmitting}
                className="min-h-12 w-full bg-primary px-8 hover:bg-primary/90 sm:w-auto"
              >
                {sent ? "접수 완료" : "문의하기"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
