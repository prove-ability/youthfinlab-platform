import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND, brandOpenGraph } from "@/lib/brand";
import { topics, topicFor, excerpt } from "@/lib/blog-topics";
import { getBlogPosts } from "@/lib/blog-posts";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";
import Button from "@/components/ui/Button";

type Props = { params: Promise<{ topic: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return topics.map((t) => ({ topic: t.slug }));
}
async function resolveTopic({ params }: Props) {
  const { topic } = await params;
  return topics.find((t) => t.slug === topic) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const t = await resolveTopic(props);
  const url = BRAND.url + "/blog/topics/" + t.slug;
  const title = t.name + " 사례와 수업 준비 | 유스핀랩";
  return {
    title,
    description: t.intro,
    alternates: { canonical: url },
    openGraph: {
      ...brandOpenGraph,
      url,
      title,
      description: t.intro,
      images: [BRAND.image],
    },
  };
}
export default async function TopicPage(props: Props) {
  const t = await resolveTopic(props);
  const posts = getBlogPosts().filter((p) => topicFor(p) === t);
  return (
    <main className="[overflow-wrap:anywhere]">
      <Section background="fade-from-brand" className="pt-24">
        <div className="mx-auto max-w-3xl">
          <Link href="/blog" className="text-sm underline underline-offset-4">
            전체 블로그
          </Link>
          <Typography.H1 className="mt-6 mb-5">{t.name}</Typography.H1>
          <Typography.P>{t.intro}</Typography.P>
          <section className="mt-8 rounded-2xl border border-border bg-background p-6">
            <h2 className="font-semibold text-xl">{t.question}</h2>
            <p className="my-4 leading-7 text-muted-foreground">{t.tip}</p>
            <Button asChild>
              <Link href="/education-inquiry">교육 문의하기</Link>
            </Button>
            {t.slug === "young-adults" && (
              <Link
                className="ml-4 inline-block py-3 underline"
                href="/financial-consulting"
              >
                재무상담 안내
              </Link>
            )}
          </section>
        </div>
      </Section>
      <Section background="default">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-bold">교육 현장 이야기</h2>
          <ul className="divide-y divide-border">
            {posts.map((p) => (
              <li key={p.id} className="py-7">
                <Link className="block group" href={"/blog/" + p.slug}>
                  <h3 className="text-xl font-semibold leading-relaxed group-hover:underline">
                    {p.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-muted-foreground">
                    {excerpt(p)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </main>
  );
}
