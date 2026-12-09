import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { profile } from "./interview";

export const metadata = {
  title: "함께하는 사람들",
  robots: { index: false, follow: false },
};

export default function PeoplePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 pb-24 pt-32 text-foreground">
      <h1 className="mb-10 text-[clamp(2.5rem,1.5rem+4vw,5rem)] font-bold tracking-tight">
        함께하는 사람들
      </h1>
      <ul aria-label="인터뷰 목록" className="border-y border-border">
        <li>
          <Link
            href={profile.href}
            className="group flex items-center justify-between gap-5 py-8 focus-visible:outline-2 focus-visible:outline-primary md:py-12"
          >
            <div>
              <p className="mb-3 text-sm font-medium text-primary">
                {profile.byline}
              </p>
              <h2 className="break-keep text-2xl font-semibold tracking-tight group-hover:underline group-hover:underline-offset-4 md:text-3xl">
                {profile.title}
              </h2>
            </div>
            <ArrowRight
              aria-hidden="true"
              className="size-5 shrink-0 text-primary"
            />
          </Link>
        </li>
      </ul>
    </main>
  );
}
