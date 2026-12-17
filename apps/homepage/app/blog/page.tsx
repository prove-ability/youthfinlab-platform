import { topics, excerpt } from "@/lib/blog-topics";
import Typography from "@/components/ui/Typography";
import Section from "@/components/ui/Section";
import Link from "next/link";
import Image from "next/image";
import { BlogPost } from "./types";
import { getBlogPosts } from "@/lib/blog-posts";
import styles from "./blog.module.css";

const Blog = () => {
  const posts = getBlogPosts();

  return (
    <main className="[overflow-wrap:anywhere]">
      <Section background="fade-from-brand" className="pt-24">
        <div className="max-w-3xl mx-auto">
          <Typography.H1 className="text-left text-foreground mb-6">
            블로그
          </Typography.H1>
          <Typography.P className="text-muted-foreground">
            유스핀랩의 금융교육 이야기를 만나보세요
          </Typography.P>
          <nav
            aria-label="대상별 금융교육 사례"
            className="mt-6 flex flex-wrap gap-3"
          >
            {topics.map((t) => (
              <Link
                key={t.slug}
                href={"/blog/topics/" + t.slug}
                className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:underline"
              >
                {t.name}
              </Link>
            ))}
          </nav>
        </div>
      </Section>

      <Section background="default">
        <div className="max-w-4xl mx-auto">
          <ul className="divide-y divide-border">
            {posts.map((post: BlogPost, index: number) => (
              <li key={post.id} className={`py-10 first:pt-0 ${styles.card}`}>
                <Link
                  href={`/blog/${post.slug}`}
                  className={`group ${styles.layout}`}
                >
                  <div className={`space-y-2 ${styles.content}`}>
                    <h2 className="scroll-m-20 text-2xl/[1.5] font-bold tracking-[-0.02em] md:text-[1.75rem]/[1.5] group-hover:text-primary transition-colors">
                      {post.title}
                    </h2>
                    <Typography.P className="text-muted-foreground line-clamp-2 [&:not(:first-child)]:mt-0">
                      {excerpt(post)}
                    </Typography.P>
                    <Typography.Muted>
                      {new Date(post.pubDate)
                        .toLocaleDateString("ko-KR", {
                          timeZone: "Asia/Seoul",
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                        })
                        .replace(/\.$/, "")}
                    </Typography.Muted>
                  </div>
                  {post.thumbnail && (
                    <div
                      className={`relative overflow-hidden rounded-lg bg-muted ${styles.thumbnail}`}
                    >
                      <Image
                        src={post.thumbnail}
                        alt={post.title}
                        fill
                        className="object-cover transition-transform group-hover:scale-105"
                        sizes="200px"
                        loading={index === 0 ? "eager" : "lazy"}
                      />
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </main>
  );
};

export default Blog;
