import Link from "next/link";
import { interview, profile } from "../interview";

export const metadata = {
  title: profile.title,
  robots: { index: false, follow: false },
};

const sections = [
  { heading: "교실에서 시작한 모의투자", questions: interview.slice(0, 4) },
  { heading: "수업에 맞춰 개발하는 일", questions: interview.slice(4, 8) },
  { heading: "다음에 만들고 싶은 것", questions: interview.slice(8) },
];

export default function InterviewPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 pb-24 pt-32 text-foreground">
      <Link
        href="/people"
        className="mb-8 inline-flex py-2 text-sm font-medium text-muted-foreground hover:text-primary"
      >
        ← 인터뷰 목록
      </Link>
      <article>
        <header className="max-w-3xl pb-12 md:pb-16">
          <p className="mb-4 text-sm font-medium text-primary">
            {profile.byline}
          </p>
          <h1 className="text-balance break-keep text-[clamp(2rem,1rem+4vw,3.75rem)] font-bold leading-tight tracking-tight">
            {profile.title}
          </h1>
          <p className="mt-5 max-w-2xl break-keep leading-relaxed text-muted-foreground">
            학생들은 가상 자금으로 주식을 사고팔며 매매 이유를 기록합니다. 이
            기록이 수업에서 어떤 대화로 이어지는지, 서비스를 개발한 만드는손에게
            물었습니다.
          </p>
        </header>
        {sections.map(({ heading, questions }) => (
          <section
            key={heading}
            className="grid gap-6 border-t border-border py-9 md:grid-cols-[1fr_2fr] md:gap-14 md:py-12"
          >
            <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
            <div className="space-y-8">
              {questions.map(({ question, answer }) => (
                <div key={question}>
                  <h3 className="mb-2 break-keep text-lg font-semibold leading-relaxed">
                    {question}
                  </h3>
                  <p className="leading-8 text-muted-foreground">{answer}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </article>
    </main>
  );
}
