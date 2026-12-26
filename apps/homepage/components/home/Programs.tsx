import { ArrowUpRight } from "lucide-react";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";

type Program = {
  target: string;
  headline: string;
  description: string;
  topics: string[];
  externalLink?: { label: string; href: string };
};

const PROGRAMS: Program[] = [
  {
    target: "청소년",
    headline: "용돈에서 투자까지,\n금융의 첫걸음",
    description:
      "유스핀 타운 메타버스와 모의투자 체험을 통해 돈이 움직이는 원리를 몸으로 익힙니다.",
    topics: ["용돈 메타버스", "모의투자 체험", "금융 기초", "소비 습관"],
    externalLink: {
      label: "유스핀 타운 바로 체험하기",
      href: "https://metaverse.youthfinlab.com",
    },
  },
  {
    target: "청년",
    headline: "사회 첫걸음에\n필요한 돈 관리",
    description:
      "수입과 지출을 정리하고, 저축·청약·연금의 우선순위를 함께 세웁니다.",
    topics: ["1:1 재무상담", "자산관리", "부채 정리"],
  },
  {
    target: "직장인·성인",
    headline: "노후까지 내다보는\n자산 관리",
    description:
      "금리와 세금부터 퇴직연금 운용까지, 지금 시기에 맞는 판단 기준을 세웁니다.",
    topics: ["퇴직연금 교육", "금융 특강", "투자 교육", "금융 사기 예방"],
  },
  {
    target: "기관·기업",
    headline: "대상에 맞춰\n설계하는 단체교육",
    description:
      "참여자 특성을 먼저 파악해 커리큘럼을 설계하고, 결과보고서까지 제공합니다.",
    topics: ["교육 용역", "맞춤 커리큘럼", "그룹 운영", "결과 보고"],
  },
];

/** Homepage: align audience, educational purpose and topics in editorial rows. */
export default function Programs() {
  return (
    <Section size="lg" background="default">
      <div className="mb-12 md:mb-20">
        <Typography.Eyebrow className="mb-5 text-primary">
          PROGRAMS
        </Typography.Eyebrow>
        <Typography.H2>
          누구에게나 맞는
          <br />
          금융교육이 있습니다
        </Typography.H2>
      </div>
      <div>
        {PROGRAMS.map(({ target, headline, description, topics, externalLink }) => (
          <article key={target} className="editorial-program">
            <p className="text-base font-semibold text-primary">{target}</p>
            <h3 className="whitespace-pre-line text-2xl font-bold leading-[1.45] tracking-tight md:text-3xl">
              {headline}
            </h3>
            <div>
              <p className="leading-[1.85] text-muted-foreground">
                {description}
              </p>
              <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
                {topics.map((topic) => (
                  <li
                    key={topic}
                    className="text-sm font-medium text-subtle-foreground"
                  >
                    {topic}
                  </li>
                ))}
              </ul>
              {externalLink && (
                <a
                  href={externalLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-primary-hover"
                >
                  {externalLink.label}
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                  <span className="sr-only"> (새 창)</span>
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
