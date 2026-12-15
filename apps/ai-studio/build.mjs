import { build } from "vite";
import { budgets, limits } from "./src/domain/inquiry.ts";
import { inquiryPath } from "./src/api/contract.ts";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { COMPANY } from "./brand.mjs";
import { courses, consultation } from "./src/domain/courses.ts";

const read = (path) => readFileSync(path, "utf8");
const escape = (value) =>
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

const slots = {
  filters,
  panels,
  options,
  inquiryPath,
  budgets: budgets.map((value) => `<option>${escape(value)}</option>`).join(""),
  ...Object.fromEntries(
    Object.entries(limits).map(([key, n]) => [key + "Limit", String(n)]),
  ),
};

async function bundle(entry, format, define = {}) {
  const output = await build({
    configFile: false,
    envFile: false,
    publicDir: false,
    define,
    build: {
      write: false,
      target: "es2022",
      minify: format === "iife" ? "esbuild" : false,
      lib: { entry, formats: [format], name: "Prove" },
    },
  });
  const [chunk, ...other] = output[0].output;
  if (chunk.type !== "chunk" || other.length || chunk.imports.length)
    throw Error("Expected one standalone bundle for " + entry);
  return chunk.code;
}

const script =
  (await bundle("src/client.ts", "iife")) + "\n;" + read("refraction.js");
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
    return escape(COMPANY[key]);
  })
  .replace("/*css*/", () => style)
  .replace("/*js*/", () => script);

const hash = (source) => createHash("sha256").update(source).digest("base64");
const worker = await bundle("src/server/worker.ts", "es", {
  PAGE_HTML: JSON.stringify(page),
  STYLE_HASH: JSON.stringify(hash(style)),
  SCRIPT_HASH: JSON.stringify(hash(script)),
});
mkdirSync("dist", { recursive: true });
writeFileSync("dist/_worker.js", worker);
