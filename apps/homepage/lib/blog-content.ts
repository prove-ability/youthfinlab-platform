import content from "@/data/blog-content.json";
export type InlinePart = {
  text: string;
  bold?: boolean;
  href?: string;
  fontSize?: number;
};
export type ContentBlock =
  | { type: "paragraph"; parts: InlinePart[] }
  | { type: "quote"; paragraphs: InlinePart[][] }
  | {
      type: "image";
      src: string;
      href?: string;
      alt: string;
      width?: number;
      height?: number;
      caption?: string;
      captionParagraphs?: InlinePart[][];
    }
  | { type: "divider" }
  | { type: "link"; href: string; title: string; description: string }
  | { type: "place"; title: string; address: string }
  | {
      type: "table";
      rows: {
        text: string;
        paragraphs?: InlinePart[][];
        colSpan: number;
        rowSpan: number;
      }[][];
    };
export interface ArticleContent {
  version: number;
  blocks: ContentBlock[];
}
export function getBlogContent(id: string): ArticleContent | undefined {
  return (content as Record<string, ArticleContent>)[id];
}
