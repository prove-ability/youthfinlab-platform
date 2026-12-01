import type { ArticleContent, InlinePart } from "@/lib/blog-content";
import styles from "./content.module.css";
import { Fragment } from "react";

function InlineParagraphs({ paragraphs }: { paragraphs: InlinePart[][] }) {
  return paragraphs.map((parts, i) => (
    <Fragment key={i}>
      {i > 0 && "\n"}
      <Inline parts={parts} />
    </Fragment>
  ));
}

function Inline({ parts }: { parts: InlinePart[] }) {
  return parts.map((part, i) => {
    const text = part.bold ? <strong>{part.text}</strong> : part.text;
    // Match author sizes at the default root size while respecting browser text enlargement.
    const style =
      part.fontSize && part.fontSize >= 8 && part.fontSize <= 96
        ? { fontSize: `${part.fontSize / 16}rem` }
        : undefined;
    return part.href ? (
      <a
        key={i}
        style={style}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {text}
        <span className="sr-only"> (새 창)</span>
      </a>
    ) : (
      <span key={i} style={style}>
        {text}
      </span>
    );
  });
}

export function ArticleBody({ content }: { content: ArticleContent }) {
  return (
    <div className={styles.body} data-article-body>
      {content.blocks.map((block, i) => {
        switch (block.type) {
          case "paragraph":
            return (
              <p key={i}>
                <Inline parts={block.parts} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={i}>
                {block.paragraphs.map((parts, j) => (
                  <p key={j}>
                    <Inline parts={parts} />
                  </p>
                ))}
              </blockquote>
            );
          case "divider":
            return <hr key={i} />;
          case "image": {
            // Preserve the original remote image without adding a runtime proxy.
            const image = (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={block.src}
                alt={block.alt}
                width={block.width}
                height={block.height}
                style={
                  block.width && block.height
                    ? { aspectRatio: `${block.width} / ${block.height}` }
                    : undefined
                }
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            );
            return (
              <figure key={i}>
                {block.href ? (
                  <a
                    href={block.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="이미지에 연결된 페이지로 이동 (새 창)"
                  >
                    {image}
                  </a>
                ) : (
                  image
                )}
                {block.caption && (
                  <figcaption>
                    {block.captionParagraphs ? (
                      <InlineParagraphs paragraphs={block.captionParagraphs} />
                    ) : (
                      block.caption
                    )}
                  </figcaption>
                )}
              </figure>
            );
          }
          case "link":
            return (
              <aside key={i} className={styles.related}>
                <a href={block.href} target="_blank" rel="noopener noreferrer">
                  {block.title} ↗<span className="sr-only"> (새 창)</span>
                </a>
                {block.description && <p>{block.description}</p>}
              </aside>
            );
          case "place":
            return (
              <aside key={i} className={styles.related}>
                <strong>{block.title}</strong>
                <p>{block.address}</p>
                <a
                  href={
                    "https://map.naver.com/p/search/" +
                    encodeURIComponent(block.title + " " + block.address)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  네이버 지도에서 보기 ↗
                  <span className="sr-only"> (새 창)</span>
                </a>
              </aside>
            );
          case "table":
            return (
              <div
                key={i}
                className={styles.tableScroll}
                tabIndex={0}
                role="region"
                aria-label="본문 표 (가로 스크롤 가능)"
              >
                <table>
                  <caption className="sr-only">원문에 포함된 표</caption>
                  <tbody>
                    {block.rows.map((row, j) => (
                      <tr key={j}>
                        {row.map((cell, k) => (
                          <td
                            key={k}
                            colSpan={cell.colSpan}
                            rowSpan={cell.rowSpan}
                          >
                            {cell.paragraphs ? (
                              <InlineParagraphs paragraphs={cell.paragraphs} />
                            ) : (
                              cell.text
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}
