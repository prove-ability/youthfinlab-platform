const sources: Record<string, string> = {
  naver_blog: "referral",
  naver: "organic",
  google: "organic",
  daum: "organic",
  bing: "organic",
  instagram: "social",
  facebook: "social",
  kakao: "social",
  youtube: "social",
  chatgpt: "referral",
  newsletter: "email",
  referral: "referral",
  direct: "none",
};
const hosts = [
  ["blog.naver.com", "naver_blog"],
  ["naver.com", "naver"],
  ["google.com", "google"],
  ["google.co.kr", "google"],
  ["daum.net", "daum"],
  ["bing.com", "bing"],
  ["instagram.com", "instagram"],
  ["facebook.com", "facebook"],
  ["kakao.com", "kakao"],
  ["youtube.com", "youtube"],
  ["chatgpt.com", "chatgpt"],
];
const campaigns = [
  "education",
  "school",
  "young_adults",
  "workplace",
  "profile",
  "blog",
  "investment",
];
export type Visit = {
  source: string;
  medium: string;
  campaign: string;
  landing: string;
};
export function parseVisit(
  value: unknown,
  paths: readonly string[]
): Visit | null {
  if (!value || typeof value !== "object") return null;
  const { source, medium, campaign, landing } = value as Visit;
  if (
    typeof source !== "string" ||
    !Object.hasOwn(sources, source) ||
    !(
      sources[source] === medium ||
      (medium === "cpc" && ["naver", "google"].includes(source))
    ) ||
    !(campaign === "" || campaigns.includes(campaign)) ||
    !paths.includes(landing)
  )
    return null;
  return { source, medium, campaign, landing };
}
export function classify(
  search: string,
  referrer: string,
  landing: string
): Visit {
  const params = new URLSearchParams(search);
  const tag = params.get("utm_source")?.toLowerCase() ?? "";
  let host = "";
  try {
    host = new URL(referrer).hostname;
  } catch {
    /* Direct navigation */
  }
  const match = (domain: string) =>
    host === domain || host.endsWith("." + domain);
  const tagged =
    Object.hasOwn(sources, tag) && !["referral", "direct"].includes(tag);
  const source = tagged
    ? tag
    : (hosts.find(([domain]) => match(domain))?.[1] ??
      (host && !match("youthfinlab.com") ? "referral" : "direct"));
  const medium =
    tagged &&
    ["google", "naver"].includes(tag) &&
    params.get("utm_medium") === "cpc"
      ? "cpc"
      : sources[source];
  const campaign = params.get("utm_campaign") ?? "";
  return {
    source,
    medium,
    campaign: tagged && campaigns.includes(campaign) ? campaign : "",
    landing,
  };
}
export function visitLabel(v: Visit) {
  return [v.source + " / " + v.medium, v.campaign, v.landing]
    .filter(Boolean)
    .join(" · ");
}
