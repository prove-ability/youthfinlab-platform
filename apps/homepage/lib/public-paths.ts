import { getBlogPosts } from "./blog-posts";
import { topics } from "./blog-topics";

export const publicPaths = [
  "/",
  "/blog",
  "/education-inquiry",
  "/customer-support",
  "/mock-investment",
  "/financial-consulting",
  "/recruit",
  ...topics.map((t) => "/blog/topics/" + t.slug),
  ...getBlogPosts().map((p) => "/blog/" + p.slug),
];
