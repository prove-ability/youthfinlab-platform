"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";
import Button from "@/components/ui/Button";
import { useEffect, useState } from "react";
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
    ["50만원 미만", "50만원 이상 ~ 300만원 미만", "300만원 이상", "예산 미정"],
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
  details: z.string(),
  agreement: z.boolean().refine((val) => val === true, {
    message: "개인정보 수집/이용 동의는 필수입니다",
  }),
});

type FormValues = z.infer<typeof formSchema>;

const EDUCATION_BUDGETS = [
  "50만원 미만",
  "50만원 이상 ~ 300만원 미만",
  "300만원 이상",
  "예산 미정",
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

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("audience") === "young-adult") {
      setValue("target", "청년/사회초년생/대학생");
    }
  }, [setValue]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/education-inquiry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error("문의 전송에 실패했습니다.");
      }

      // 성공 처리 (예: 알림 표시, 페이지 이동 등)
      alert("문의가 성공적으로 전송되었습니다.");
    } catch (error) {
      console.error("Error:", error);
      alert("문의 전송 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main>
      <Section background="fade-from-brand" className="py-24">
        <div className="max-w-3xl mx-auto">
          <Typography.H1 className="text-center text-foreground mb-6">
            교육 견적 요청하기
          </Typography.H1>
          <div className="text-center mb-12 space-y-2">
            <Typography.P className="text-lg font-medium">
              예산이나 일정이 정해지기 전에도 문의하실 수 있어요.
            </Typography.P>
            <Typography.P className="text-foreground/80 [&:not(:first-child)]:mt-0">
              교육 대상에 맞는 프로그램과 견적을 안내해 드립니다.
            </Typography.P>
          </div>
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-8 bg-background/95 backdrop-blur-sm rounded-lg p-8 shadow-lg"
          >
            <FormField label="이름" name="name" required errors={errors}>
              <input
                id="name"
                required
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "name-error" : undefined}
                {...register("name")}
                type="text"
                className="w-full px-4 py-2 border rounded-md bg-background"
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
                required
                aria-invalid={Boolean(errors.organization)}
                aria-describedby={
                  errors.organization ? "organization-error" : undefined
                }
                {...register("organization")}
                type="text"
                className="w-full px-4 py-2 border rounded-md bg-background"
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
                required
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={
                  errors.phoneNumber ? "phoneNumber-error" : undefined
                }
                {...register("phoneNumber", {
                  onChange: (e) => {
                    const formattedNumber = formatPhoneNumber(e.target.value);
                    setValue("phoneNumber", formattedNumber, {
                      shouldValidate: true,
                    });
                  },
                })}
                type="tel"
                placeholder="010-0000-0000"
                maxLength={13}
                className="w-full px-4 py-2 border rounded-md bg-background"
              />
            </FormField>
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
              label="상세 내용 (선택)"
              name="details"
              errors={errors}
            >
              <textarea
                id="details"
                aria-invalid={Boolean(errors.details)}
                aria-describedby={errors.details ? "details-error" : undefined}
                {...register("details")}
                placeholder="예: 중학교 2학년 약 60명, 5월 중 모의투자 수업을 희망해요."
                rows={6}
                className="w-full px-4 py-2 border rounded-md bg-background resize-none"
              />
            </FormField>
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
              isLoading={isSubmitting}
              className="w-full bg-primary hover:bg-primary/90"
            >
              교육 견적 요청하기
            </Button>
          </form>
        </div>
      </Section>
    </main>
  );
}
