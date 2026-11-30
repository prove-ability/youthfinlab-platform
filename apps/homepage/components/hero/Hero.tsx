import Link from "next/link";
import { ArrowRight, ArrowDown } from "lucide-react";
import Button from "@/components/ui/Button";

/** Homepage-only editorial hero; preserve original copy and conversion targets. */
export default function Hero() {
  return (
    <section className="editorial-hero">
      <div className="container mx-auto max-w-content px-6">
        <p className="mb-8 text-sm font-semibold tracking-[0.12em] text-primary">
          YOUTHFINLAB
        </p>
        <h1 className="editorial-display">
          모두를 위한
          <br />
          금융의 시작
        </h1>
        <div className="editorial-hero-bottom">
          <p className="text-lg leading-[1.8] text-muted-foreground md:text-xl">
            금융지식이 만드는 큰 변화,
            <br />
            금융교육 전문기업 유스핀랩과 함께하세요
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="xl" asChild>
              <Link href="/education-inquiry">
                교육 문의하기
                <ArrowRight />
              </Link>
            </Button>
            <Button variant="ghost" size="xl" asChild>
              <Link href="/blog" prefetch={false}>
                <span className="sr-only">금융교육 이야기 </span>자세히 보기
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
        <a
          href="#mission"
          aria-label="아래 내용 보기"
          className="mt-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-primary"
        >
          <ArrowDown className="h-5 w-5" />
        </a>
      </div>
    </section>
  );
}
