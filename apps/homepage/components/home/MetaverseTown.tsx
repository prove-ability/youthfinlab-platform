import Link from "next/link";
import { ArrowRight, ArrowUpRight, Coins, Compass, PiggyBank, ShieldCheck } from "lucide-react";

import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";

const METAVERSE_URL = "https://metaverse.youthfinlab.com";

const HIGHLIGHTS = [
  {
    icon: Compass,
    title: "2F 체육관 OX 아레나 · 금융 교실",
    description:
      "학교 수업부터 기업 연수·워크숍까지, 2D 메타버스를 탐험하며 단계별 금융 퀴즈와 팀 액티비티를 즐깁니다.",
  },
  {
    icon: PiggyBank,
    title: "학생·임직원 자산 시뮬레이션",
    description:
      "스타터 단리 5%부터 마스터·연수 복리 8%까지, 목표 저축과 복리 자산 증식 원리를 플레이로 체감합니다.",
  },
  {
    icon: ShieldCheck,
    title: "합리적 의사결정 · 리스크 방어",
    description:
      "경제 도구(보험권·저금통)와 소비 선택을 비교하고 돌발 지출과 반짝 세일을 스스로 판단합니다.",
  },
  {
    icon: Coins,
    title: "실시간 분석 · 5대 금융 성향 리포트",
    description:
      "세션이 끝나면 참여자별 금융 성향 리포트 카드(PNG)와 강사·담당자용 분석 CSV를 즉시 제공합니다.",
  },
];

/**
 * 학교·기업 연수 게이미피케이션 2D 금융 메타버스(유스핀 타운) 소개 및 바로 입장 섹션.
 */
export default function MetaverseTown() {
  return (
    <Section size="lg" background="default">
      <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5">
          <Typography.Eyebrow className="mb-5 text-primary">
            게이미피케이션 · 2D 금융 메타버스
          </Typography.Eyebrow>
          <Typography.H2 className="text-balance text-foreground">
            직접 플레이하며 익히는
            <br />
            유스핀 타운
          </Typography.H2>
          <p className="mt-6 text-lg/[1.8] text-muted-foreground">
            학교 금융 수업부터 기업 임직원 연수·워크숍까지. youthfinlab 메타버스에서
            퀴즈·자산 운용·합리적 의사결정을 게이미피케이션으로 경험해 보세요.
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
