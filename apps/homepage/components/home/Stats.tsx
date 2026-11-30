import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";
import { LECTURE_LOCATION } from "@/app/constants/partners";
export default function Stats() {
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
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            금융교육을 진행한 곳
          </h3>
          <label className="partner-carousel-control min-h-6 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              defaultChecked
              aria-controls="partner-carousel-list"
              className="size-4 accent-primary"
            />
            자동 스크롤
          </label>
        </div>
        <div
          id="partner-carousel-list"
          className="partner-carousel-window mt-6"
        >
          {[false, true].map((isCopy) => (
            <ul
              key={String(isCopy)}
              role="list"
              aria-hidden={isCopy || undefined}
              className="partner-carousel-group flex flex-wrap gap-x-8 gap-y-5"
            >
              {LECTURE_LOCATION.map((name) => (
                <li key={name} className="text-base font-semibold md:text-lg">
                  {name}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </Section>
  );
}
