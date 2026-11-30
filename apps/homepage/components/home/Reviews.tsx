import { Star } from "lucide-react";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";
import { REVIEWS } from "@/app/constants/reviews";
/** Homepage: retain every review and let visitors control the reading pace. */
export default function Reviews() {
  return (
    <Section size="lg" background="default">
      <div className="mb-12 md:mb-16">
        <Typography.Eyebrow className="mb-5 text-primary">
          REVIEWS
        </Typography.Eyebrow>
        <Typography.H2>
          교육의 효과를 증명하는
          <br />
          수강생 후기
        </Typography.H2>
      </div>
      <div
        className="editorial-reviews"
        role="region"
        aria-label="수강생 후기, 좌우로 스크롤하여 모두 보기"
        tabIndex={0}
      >
        <ul className="flex gap-6 pb-6">
          {REVIEWS.map((review, index) => (
            <li key={index} className="editorial-review">
              <div
                role="img"
                aria-label={`5점 만점에 ${review.rating}점`}
                className="mb-6 flex gap-1 text-primary"
              >
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    aria-hidden
                    className={
                      i < review.rating ? "h-4 w-4 fill-current" : "h-4 w-4"
                    }
                  />
                ))}
              </div>
              <blockquote className="flex-1 text-lg leading-[1.8]">
                {review.content}
              </blockquote>
              <p className="mt-8 text-sm font-semibold">{review.program}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {review.author}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
