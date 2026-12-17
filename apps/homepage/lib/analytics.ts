import { classify, parseVisit, type Visit } from "./attribution";
export const preference = "yfl-analysis-v1";
export const visitorKey = "yfl-visitor-v1";
export const visitorLabels = {
  external: "일반 방문자",
  internal_01: "내부 01",
  internal_02: "내부 02",
  test: "개발·테스트",
};
export type Visitor = keyof typeof visitorLabels;
export function visitorType(): Visitor {
  try {
    const key = localStorage.getItem(visitorKey);
    if (key && Object.hasOwn(visitorLabels, key)) return key as Visitor;
  } catch {
    // Storage may be unavailable.
  }
  return "external";
}
export function refreshVisitor() {
  send("set", { visitor_type: visitorType() });
}
const storageKey = "yfl-visit-v1";
const ttl = 30 * 60 * 1000;
let visit: Visit | null = null;
let lastSeen = 0;
let previous = "";
let tagId = "";
let paths: readonly string[] = [];
let active = false;
declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}
function send(...args: unknown[]) {
  if (!args.length) return;
  try {
    if (!active) return;
    // Google tag consumes an Arguments object, not an array.
    // eslint-disable-next-line prefer-rest-params
    (window.dataLayer ??= []).push(arguments);
  } catch {
    /* Tracking must never affect a submission. */
  }
}
function path() {
  try {
    const current = decodeURIComponent(location.pathname);
    return paths.includes(current) ? current : "";
  } catch {
    return "";
  }
}
function remember() {
  lastSeen = Date.now();
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ visit, lastSeen }));
  } catch {
    /* Use memory only */
  }
}
function restore() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (saved && Date.now() - saved.lastSeen < ttl)
      visit = parseVisit(saved.visit, paths);
  } catch {
    /* Ignore invalid storage */
  }
}
export function attribution() {
  if (!active || !path()) return undefined;
  if (Date.now() - lastSeen >= ttl) visit = classify("", "", path());
  remember();
  return visit ?? undefined;
}
export function track(
  name:
    | "inquiry_click"
    | "contact_chat_click"
    | "contact_phone_click"
    | "contact_email_click"
    | "inquiry_validation_error"
    | "inquiry_start"
    | "inquiry_submit"
    | "generate_lead"
    | "inquiry_error"
    | "page_view"
) {
  const v = attribution();
  if (!v) return;
  send("event", name, {
    send_to: tagId,
    visitor_type: visitorType(),
    page_location: location.origin + encodeURI(path()),
    page_referrer:
      previous === location.origin + encodeURI(path()) ? "" : previous,
    lead_source: v.source,
    lead_medium: v.medium,
    lead_campaign: v.campaign || "none",
    entry_path: v.landing,
  });
}
export function view(id: string, allowed: readonly string[]) {
  paths = allowed;
  const current = path();
  if (!current || !/^G-[A-Z0-9]{6,16}$/.test(id)) return;
  const url = location.origin + encodeURI(current);
  if (active && previous === url) return;
  if (!active) {
    tagId = id;
    Object.assign(window, { ["ga-disable-" + id]: false });
    const incoming = classify(location.search, document.referrer, current);
    if (incoming.source === "direct") restore();
    visit ??= incoming;
    remember();
    active = true;
    send("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    // Apply URL filtering before the tag initializes its first page view.
    send("set", {
      visitor_type: visitorType(),
      send_page_view: false,
      page_location: url,
      page_referrer: "",
    });
    send("js", new Date());
    send("config", id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: "none",
      cookie_expires: 60 * 60 * 24 * 90,
      page_location: url,
      page_referrer: "",
      ...(visit.source !== "direct"
        ? {
            campaign_source: visit.source,
            campaign_medium: visit.medium,
            campaign_name: visit.campaign || "(not set)",
          }
        : {}),
    });
    if (!document.getElementById("yfl-google-tag")) {
      const script = document.createElement("script");
      script.id = "yfl-google-tag";
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      document.head.appendChild(script);
    }
  }
  track("page_view");
  previous = url;
}
export function disable() {
  active = false;
  visit = null;
  previous = "";
  if (tagId) Object.assign(window, { ["ga-disable-" + tagId]: true });
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    /* Storage may be blocked */
  }
  for (const key of ["_ga", "_ga_" + tagId.slice(2)]) {
    document.cookie = key + "=; Max-Age=0; Path=/; Secure; SameSite=Lax";
  }
}
