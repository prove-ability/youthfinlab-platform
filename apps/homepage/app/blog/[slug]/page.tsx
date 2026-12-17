import { BRAND } from "@/lib/brand";
import { summaries, topicFor, excerpt, related } from "@/lib/blog-topics";
import { notFound } from "next/navigation";
import { getBlogPost, getBlogPosts } from "@/lib/blog-posts";
import Section from "@/components/ui/Section";
import Typography from "@/components/ui/Typography";
import Button from "@/components/ui/Button";

import { Metadata } from "next";
import { ArticleBody } from "./ArticleBody";
import { getBlogContent } from "@/lib/blog-content";
import Link from "next/link";

interface Props {
  params: Promise<{ slug: string }>;
}

// Prerender archived posts and their metadata together.
export function generateStaticParams() {
  return getBlogPosts().map(({ slug }) => ({ slug }));
}

export default async function BlogPostPage({ params }: Props) {
  const slug = (await params).slug;
  const decodedSlug = slug;
  const post = getBlogPost(decodedSlug);

  if (!post) {
    notFound();
  }

  const content = getBlogContent(post.id);

  const topic = topicFor(post);
  const url = BRAND.url + "/blog/" + encodeURIComponent(post.slug);
  const photo = content?.blocks.find((b) => b.type === "image");
  const trail = [
    { name: "홈", href: "/" },
    { name: "블로그", href: "/blog" },
    ...(topic
      ? [{ name: topic.name, href: "/blog/topics/" + topic.slug }]
      : []),
    { name: post.title, href: "/blog/" + encodeURIComponent(post.slug) },
  ];
  const author = {
    "@type": "Organization",
    "@id": BRAND.url + "/#organization",
    name: BRAND.name,
    url: BRAND.url,
  };
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        mainEntityOfPage: url,
        url,
        headline: post.title,
        datePublished: post.pubDate,
        author,
        publisher: author,
        description: excerpt(post),
        inLanguage: "ko-KR",
        image: photo?.src || post.thumbnail,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: trail.map(({ name, href }, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: BRAND.url + href,
        })),
      },
    ],
  };
  return (
    <main className="[overflow-wrap:anywhere]">
      <Section background="fade-from-brand" className="pt-24">
        <article className="max-w-3xl mx-auto">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
            }}
          />
          <nav
            aria-label="현재 위치"
            className="mb-6 text-sm text-muted-foreground"
          >
            <ol className="flex gap-2 flex-wrap">
              {trail.map(({ name, href }, i) => (
                <li
                  key={href}
                  className={
                    i === trail.length - 1
                      ? "min-w-0 flex flex-1 items-center"
                      : "flex items-center"
                  }
                >
                  {i > 0 && (
                    <span aria-hidden="true" className="mr-2">
                      /
                    </span>
                  )}
                  <Link
                    href={href}
                    aria-current={i === trail.length - 1 ? "page" : undefined}
                    className="truncate py-1 hover:underline aria-[current=page]:underline"
                  >
                    {name}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <Typography.H1 className="mb-6 text-[1.75rem]/[1.5] md:text-[2.75rem]/[1.45] [overflow-wrap:anywhere] text-balance">
            {post.title}
          </Typography.H1>
          <Typography.P className="text-muted-foreground mb-8">
            {new Date(post.pubDate).toLocaleDateString("ko-KR", {
              timeZone: "Asia/Seoul",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </Typography.P>
          {summaries[post.id] && (
            <p className="mb-8 border-l-4 border-primary pl-5 leading-7">
              {summaries[post.id]}
            </p>
          )}
          {content ? (
            <ArticleBody content={content} />
          ) : (
            <Typography.P className="mb-8">
              본문을 준비하고 있습니다. 아래 원문 링크에서 전체 내용을 확인하실
              수 있습니다.
            </Typography.P>
          )}
          <div className="mt-12 border-t border-border pt-6">
            <Typography.P className="mb-4 text-sm text-muted-foreground">
              유스핀랩 네이버 블로그에 게시한 글입니다. 원문의 글과 사진을
              홈페이지에서도 읽을 수 있도록 옮겼습니다.
            </Typography.P>
            <Button asChild variant="outline">
              <Link href={post.link} target="_blank" rel="noopener noreferrer">
                네이버 블로그 원문 보기 ↗
                <span className="sr-only"> (새 창)</span>
              </Link>
            </Button>
          </div>
        </article>
        <div className="max-w-3xl mx-auto">
          <section className="mt-12 border-t border-border pt-8">
            <h2 className="text-xl font-bold">
              {topic ? topic.name + " 더 읽기" : "다른 금융교육 이야기"}
            </h2>
            <ul className="my-5 space-y-3">
              {related(post, getBlogPosts()).map((p) => (
                <li key={p.id}>
                  <Link
                    href={"/blog/" + p.slug}
                    className="underline underline-offset-4 leading-7"
                  >
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
            {topic && (
              <Link
                className="block mb-5 underline underline-offset-4"
                href={"/blog/topics/" + topic.slug}
              >
                {topic.question}
              </Link>
            )}
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/education-inquiry">교육 문의하기</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/mock-investment">모의투자체험 알아보기</Link>
              </Button>
            </div>
          </section>
        </div>
      </Section>
    </main>
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const decodedSlug = slug;
  const post = getBlogPost(decodedSlug);

  if (!post) notFound();

  const keywords = [
    "금융교육",
    "경제교육",
    "금융교육강사",
    "청소년금융교육",
    "금융캠프",
    "경제교육강사",
    "금융연수",
    "금융특강",
    "취약계층금융교육",
    "자립지원청년금융교육",
    "고립은둔금융교육",
  ].join(", ");

  return {
    title: `${post.title} - 유스핀랩`,
    description: excerpt(post),
    keywords,
    alternates: {
      canonical: `https://www.youthfinlab.com/blog/${encodeURIComponent(post.slug)}`,
    },
    openGraph: {
      title: `${post.title} - 유스핀랩`,
      description: excerpt(post),
      url: `https://www.youthfinlab.com/blog/${post.slug}`,
      siteName: "유스핀랩",
      locale: "ko_KR",
      type: "article",
      publishedTime: post.pubDate,
      images: ["/brand/social-card.png"],
    },
    twitter: {
      card: "summary_large_image",
      images: ["/brand/social-card.png"],
      title: post.title,
      description: excerpt(post),
    },
  };
}
