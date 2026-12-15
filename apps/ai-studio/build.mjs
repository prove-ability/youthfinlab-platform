import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { COMPANY } from "./brand.mjs";
import { courses, consultation } from "./courses.js";

const read = path => readFileSync(path, "utf8");
const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const filters = courses.map(({ id, group }) =>
  `<button type="button" aria-controls="${id}" aria-pressed="false">${escape(group)}</button>`
).join("\n");

const panels = courses.map(({ id, group, title, description, steps }) => `
  <article class="course" id="${id}" aria-label="${escape(group)}">
    <div>
      <h3>${escape(title)}</h3>
      <p>${escape(description)}</p>
      <a href="#contact">${id === "automation" ? "자동화 상담 신청하기" : "이 과정 문의하기"} ↗</a>
    </div>
    <ol>${steps.map(step => `<li>${escape(step)}</li>`).join("")}</ol>
  </article>`).join("\n");

const options = [consultation, ...courses].map(({ id, title }) =>
  `<option value="${id}">${escape(title)}</option>`
).join("\n");

const slots = { filters, panels, options };
const script = read("client.js") + "\n;" + read("refraction.js");
const style = read("style.css") + "\n" + read("glass.css");
const page = read("index.html")
  .replace(/{{(\w+)}}/g, (_, key) => slots[key] ?? escape(COMPANY[key]))
  .replace("/*css*/", () => style)
  .replace("/*js*/", () => script);

const hash = source => createHash("sha256").update(source).digest("base64");
const worker = read("worker.js")
  .replace('import { courses, consultation } from "./courses.js";',
    () => read("courses.js").replaceAll("export const", "const"))
  .replace("SCRIPT_HASH", hash(script))
  .replace("STYLE_HASH", hash(style))
  .replace("/*html*/''", () => JSON.stringify(page));

mkdirSync("dist", { recursive: true });
writeFileSync("dist/_worker.js", worker);
