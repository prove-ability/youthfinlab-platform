import Link from "next/link";
import { ArrowRight, ArrowUpRight, Coins, Compass, PiggyBank, ShieldCheck } from "lucide-react";

import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";

const METAVERSE_URL = "https://metaverse.youthfinlab.com";

const HIGHLIGHTS = [
  {
    icon: Compass,
    title: "OX 광장 · 단답 퀴즈 센터",
    description:
      "2D 타운을 직접 걸어 다니며 초·중·고 학년별 금융 퀴즈를 풀고 용돈을 모읍니다.",
  },
  {
    icon: PiggyBank,
    title: "유스핀 은행 · 단리·복리 이자",
    description:
      "초등 단리 5%부터 고등 복리 8%까지, 목표 저축과 이자 정산 원리를 몸으로 체감합니다.",
  },
  {
    icon: ShieldCheck,
    title: "욕구 vs 자산 · 생활 보험권",
    description:
      "치장·가구(욕구)와 저금통·보험권(자산)의 차이를 비교하고 돌발 지출과 반짝 세일을 판단합니다.",
  },
  {
    icon: Coins,
    title: "용돈기입장 · 5대 소비 성향",
    description:
      "활동이 끝나면 개인별 용돈기입장과 소비 성향 리포트, 교사용 학급 분석 CSV를 제공합니다.",
  },
];

/**
 * 초·중·고 용돈 교육 2D 메타버스(유스핀 타운) 소개 및 바로 입장 섹션.
 */
export default function MetaverseTown() {
  return (
    <Section size="lg" background="default">
      <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5">
          <Typography.Eyebrow className="mb-5 text-primary">
            용돈 교육 · 2D 메타버스
          </Typography.Eyebrow>
          <Typography.H2 className="text-balance text-foreground">
            직접 걸어 다니며 배우는
            <br />
            유스핀 타운
          </Typography.H2>
          <p className="mt-6 text-lg/[1.8] text-muted-foreground">
            초·중·고 학생이 메타버스 마을에서 퀴즈로 용돈을 벌고, 저축·보험·계획
            소비까지 스스로 결정해보는 체험형 용돈 교육 플랫폼입니다.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button size="lg" asChild>
              <a
                href={METAVERSE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                유스핀 타운 입장하기
                <ArrowUpRight className="h-4 w-4" aria-hidden />
                <span className="sr-only"> (새 창)</span>
              </a>
            </Button>
            <Link
              href="/education-inquiry"
              className="inline-flex items-center gap-1.5 text-base font-semibold text-primary transition-colors hover:text-primary-hover"
            >
              수업 도입 문의하기
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h3 className="text-lg font-bold text-foreground">{title}</h3>
              <p className="mt-2 text-sm/[1.75] text-muted-foreground">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </Section>
  );
}
