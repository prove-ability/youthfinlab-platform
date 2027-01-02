import CarouselTrack from "./CarouselTrack";
import Image from "next/image";
import { cn } from "@repo/utils";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";
import { LECTURE_LOCATION, PARTNER_LOGOS } from "@/app/constants/partners";

function logoStyle(name: (typeof LECTURE_LOCATION)[number]) {
  // Blend the two white JPEG backgrounds into the section in both themes.
  const blend = "mix-blend-multiply dark:mix-blend-screen";
  if (name === "용인청년LAB") {
    // The square source has wide margins above and below the wordmark.
    return `${blend} object-cover object-[center_47%] dark:filter-[grayscale(1)_invert(1)_brightness(2.8)_contrast(1.15)]`;
  }
  if (name === "KSD나눔재단") {
    // The lower wordmark carries more visual weight than the upper symbol.
    return `${blend} -translate-y-1.5 object-scale-down dark:filter-[grayscale(1)_invert(1)_brightness(1.8)]`;
  }
  return "object-scale-down dark:brightness-0 dark:invert";
}

export default function Stats() {
  const renderItems = (isCopy: boolean) =>
    LECTURE_LOCATION.map((name) => (
      <li
        key={name}
        className="flex h-16 w-40 items-center justify-center bg-muted px-3 md:w-44"
      >
        <Image
          src={PARTNER_LOGOS[name]}
          alt={isCopy ? "" : name}
          unoptimized
          width={160}
          height={48}
          className={cn(
            "h-10 w-full",
            logoStyle(name),
            name === "하나은행" || name === "하나증권"
              ? "max-w-[116px]"
              : "max-w-32"
          )}
        />
      </li>
    ));

  return (
    <Section size="lg" background="muted">
      <div className="editorial-split">
        <div>
          <Typography.Eyebrow className="mb-5 text-primary">
            YOUTHFINLAB IN NUMBERS
          </Typography.Eyebrow>
          <Typography.H2>
            숫자가 증명하는
            <br />
            유스핀랩의 금융교육
          </Typography.H2>
        </div>
        <dl className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="border-t border-border-strong pt-6">
            <dt className="text-base font-medium text-muted-foreground">
              누적 교육 횟수
            </dt>
            <dd className="mt-4 text-5xl font-bold tracking-tight md:text-6xl">
              500<span className="text-primary">+</span>
              <span className="ml-2 text-xl">회</span>
            </dd>
            <dd className="mt-4 text-sm text-muted-foreground">
              참여 학생 누적 1만 명 이상
            </dd>
          </div>
          <div className="border-t border-border-strong pt-6">
            <dt className="text-base font-medium text-muted-foreground">
              교육 만족도
            </dt>
            <dd className="mt-4 text-5xl font-bold tracking-tight md:text-6xl">
              98<span className="text-primary">%</span>
            </dd>
            <dd className="mt-4 text-sm text-muted-foreground">
              수강생이 다시 듣고 싶은 교육
            </dd>
          </div>
        </dl>
      </div>
      <div className="partner-carousel mt-16 border-t border-border-strong pt-8 md:mt-24">
        <h3 className="text-sm font-semibold text-muted-foreground">
          금융교육을 진행한 곳
        </h3>
        <div className="partner-carousel-window mt-6 overflow-hidden">
          <CarouselTrack
            primary={renderItems(false)}
            duplicate={renderItems(true)}
            listClassName="partner-carousel-group flex shrink-0 gap-8 pr-8 whitespace-nowrap"
            defaultDuration={60}
          />
        </div>
      </div>
    </Section>
  );
}
