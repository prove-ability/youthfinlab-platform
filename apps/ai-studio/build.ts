import { bundle } from "./bundle.ts";
import { budgets, limits } from "./src/domain/inquiry.ts";
import { inquiryPath } from "./src/api/contract.ts";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { COMPANY } from "./brand.ts";
import { courses, consultation } from "./src/domain/courses.ts";

const read = (path: string) => readFileSync(path, "utf8");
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
    ({ id, group, title, description, steps }) => `
  <article class="course" id="${id}" aria-label="${escape(group)}">
    <div>
      <h3>${escape(title)}</h3>
      <p>${escape(description)}</p>
      <a href="#contact">${id === "automation" ? "자동화 상담 신청하기" : "이 과정 문의하기"} ↗</a>
    </div>
    <ol>${steps.map((step) => `<li>${escape(step)}</li>`).join("")}</ol>
  </article>`,
  )
  .join("\n");

const options = [consultation, ...courses]
  .map(({ id, title }) => `<option value="${id}">${escape(title)}</option>`)
  .join("\n");

const mark = read("src/components/mark.svg").trim();
const slots: Record<string, string> = {
  mark,
  favicon: encodeURIComponent(mark.replace("currentColor", "#293fe5")),
  filters,
  panels,
  options,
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
const style = ["src/styles/tokens.css", "style.css", "glass.css"]
  .map(read)
  .join("\n");
const page = read("index.html")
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

const hash = (source: string) =>
  createHash("sha256").update(source).digest("base64");
const worker = await bundle("src/server/worker.ts", "es", {
  PAGE_HTML: JSON.stringify(page),
  STYLE_HASH: JSON.stringify(hash(style)),
  SCRIPT_HASH: JSON.stringify(hash(script)),
});
mkdirSync("dist", { recursive: true });
writeFileSync("dist/_worker.js", worker);
