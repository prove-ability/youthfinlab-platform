import { mkdirSync, writeFileSync } from "node:fs";
import worker from "./tests/artifact.ts";
import { bundle } from "./bundle.ts";

const response = await worker.fetch(new Request("https://example.org/"));
const html = await response.text();
const work = await (
  await worker.fetch(new Request("https://example.org/work"))
).text();
const mock = await bundle("tests/mock.ts", "iife");
const runner = await bundle("tests/browser.ts", "iife");
const fixture = (html: string) =>
  html.replace("<head>", () => `<head><script>${mock}</script>`);
mkdirSync("dist-check", { recursive: true });
writeFileSync(
  "dist-check/index.html",
  `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'">
<title>PROVE UI checks</title><body>
<script id="source" type="application/json">${JSON.stringify([fixture(html), fixture(work)]).replaceAll("<", "\\u003c")}</script>
<script>${runner}</script></body>`,
);
