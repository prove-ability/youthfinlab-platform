import { promptPages } from "./prompts/render.ts";
import { formats, programPlan } from "./src/domain/courses.ts";
import { bundle } from "./bundle.ts";
import { budgets, limits } from "./src/domain/inquiry.ts";
import { inquiryPath } from "./src/api/contract.ts";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { COMPANY } from "./brand.ts";
import { routes, pdf } from "./pages.ts";
import {
  courses,
  consultation,
  profile,
  processSteps,
  duration,
} from "./src/domain/courses.ts";

const read = (path: string) =>
  readFileSync(path, "utf8").replace(/\r\n?/g, "\n");
const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const filters = courses
  .map(
    ({ id, group }) =>
      `<button type="button" aria-controls="${id}" aria-pressed="false">${escape(group)}</button>`,
  )
  .join("\n");

const panels = courses
  .map(
    (c) => `
<article class="course" id="${c.id}" aria-label="${c.group}">
<div><div class="byline">입문　/　2시간 · 6시간 · 16시간</div><h3>${c.title}</h3>
<p>${c.description}</p><b>2시간 · ${c.result} / 6시간 · ${programPlan(c.id).short[0]} / 16시간 · ${programPlan(c.id).short[1]}</b>
<div class="links"><a href="/courses/${c.id}">수업 순서와 준비물 →</a><a href="#contact">이 과정 문의하기 ↗</a></div></div>
<ol><li><b>모든 과정의 첫 2시간</b></li>${c.steps.map(([t, k]) => `<li>${k}<small>${t}분</small></li>`).join("")}</ol></article>`,
  )
  .join("");
const processList = processSteps
  .map(([k, v]) => `<li><b>${k}</b><p>${v}</p></li>`)
  .join("");
const options = [consultation, ...courses]
  .map(({ id, title }) => `<option value="${id}">${escape(title)}</option>`)
  .join("\n");

const mark = '<img src="/assets/prove.svg" width="40" height="40" alt="">';
const slots: Record<string, string> = {
  pdf,
  profile,
  processList,
  mark,

  filters,
  panels,
  options,
  timeOptions: formats.map(([h, label]) => `<option value="${h}">${h}시간 · ${label}</option>`).join(""),
  inquiryPath,
  budgets: budgets.map((value) => `<option>${escape(value)}</option>`).join(""),
  ...Object.fromEntries(
    Object.entries(limits).map(([key, n]) => [key + "Limit", String(n)]),
  ),
};

const script =
  "/*\n" +
  read("THIRD_PARTY_NOTICES.txt") +
  "*/\n" +
  (await bundle("src/client.ts", "iife"));
const style = [
  "src/styles/tokens.css",
  "style.css",
  "glass.css",
  "src/styles/studio.css",
  "src/styles/typography.css",
]
  .map(read)
  .join("\n");
const render = (template: string) =>
  template
    .replace(/{{>(\w+)}}/g, (_, name) =>
      read(`src/components/${name}.html`).trimEnd(),
    )
    .replace(/{{(\w+)}}/g, (_, key) => {
      if (Object.hasOwn(slots, key)) return slots[key];
      if (!Object.hasOwn(COMPANY, key))
        throw Error("Unknown template slot " + key);
      return escape(COMPANY[key as keyof typeof COMPANY]);
    })
    .replace("/*css*/", () => style)
    .replace("/*js*/", () => script);

const page = render(read("index.html"));
const pages = routes(
  render(
    "{{>hero}}{{>programs}}{{>method}}{{>instructor}}{{>process}}{{>faq}}",
  ),
);
const hash = (source: string) =>
  createHash("sha256").update(source).digest("base64");
const worker = await bundle("src/server/worker.ts", "es", {
  PROMPTS: JSON.stringify(promptPages(hash)),
  PAGES: JSON.stringify(pages),
  SHARE64: JSON.stringify(readFileSync("prove-share.png").toString("base64")),
  PDF64: JSON.stringify(readFileSync("PROVE-AI.pdf").toString("base64")),
  PAGE_HTML: JSON.stringify(page),
  STYLE_HASH: JSON.stringify(hash(style)),
  SCRIPT_HASH: JSON.stringify(hash(script)),
});
mkdirSync("dist", { recursive: true });
writeFileSync("dist/_worker.js", worker);

mkdirSync("dist/assets", {recursive:true});
for (const file of ["PretendardVariable.woff2","LICENSE.txt"])
  copyFileSync("assets/"+file,"dist/assets/"+file);
copyFileSync("src/components/mark.svg","dist/assets/prove.svg");
writeFileSync("dist/_routes.json",JSON.stringify({version:1,include:["/*"],exclude:["/assets/*"]}));
