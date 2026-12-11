import { BRAND } from "@/lib/brand";

export function getBlogPath(slug: string): string {
  return "/blog/" + encodeURIComponent(slug);
}

export function getBlogCanonicalUrl(slug: string): string {
  return BRAND.url + getBlogPath(slug);
}
