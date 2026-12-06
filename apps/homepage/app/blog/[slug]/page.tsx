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

  const isYoungAdult = /청년|사회초년생|대학생/.test(post.title);
  const content = getBlogContent(post.id);

  return (
    <main>
      <Section background="fade-from-brand" className="pt-24">
        <article className="max-w-3xl mx-auto">
          <Typography.H1 className="mb-6 text-[1.75rem]/[1.5] md:text-[2.75rem]/[1.45] [overflow-wrap:anywhere] text-balance">
            {post.title}
          </Typography.H1>
          <Typography.P className="text-muted-foreground mb-8">
            {new Date(post.pubDate).toLocaleDateString("ko-KR", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </Typography.P>
          {content ? (
            <ArticleBody content={content} />
          ) : (
            <Typography.P className="mb-8">
              본문을 준비하고 있습니다. 아래 원문 링크에서 전체 내용을 확인하실
              수 있습니다.
            </Typography.P>
          )}
          <div className="mt-8">
            <Button asChild>
              <Link href={isYoungAdult ? "/education-inquiry?audience=young-adult" : "/education-inquiry"}>
                {isYoungAdult ? "우리 기관도 청년 금융교육 견적 받기" : "우리 기관 교육 견적 받기"}
              </Link>
            </Button>
          </div>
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
    description: `${post.description} | 금융교육 전문기업 유스핀랩의 금융교육 이야기입니다. 청소년금융교육, 금융캠프, 금융특강 등 다양한 금융교육 프로그램을 제공합니다.`,
    keywords,
    alternates: {
      canonical: `https://www.youthfinlab.com/blog/${encodeURIComponent(post.slug)}`,
    },
    openGraph: {
      title: `${post.title} - 유스핀랩`,
      description: `${post.description} | 금융교육 전문기업 유스핀랩의 금융교육 이야기입니다. 청소년금융교육, 금융캠프, 금융특강 등 다양한 금융교육 프로그램을 제공합니다.`,
      url: `https://www.youthfinlab.com/blog/${post.slug}`,
      siteName: "유스핀랩",
      locale: "ko_KR",
      type: "article",
      images: ["/brand/social-card.png"],
    },
    twitter: {
      card: "summary_large_image",
      images: ["/brand/social-card.png"],
      title: post.title,
      description: post.description,
    },
  };
}
