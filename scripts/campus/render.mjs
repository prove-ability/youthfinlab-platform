// Run from the repository root with `node scripts/campus/render.mjs`.
// Generates the static ground and architecture. No production server or DB required.
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, "../../apps/metaverse");
const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve("vite"))("esbuild");
const { outputFiles } = await build({
  entryPoints: [join(here, "landscape.mjs")],
  bundle: true,
  platform: "browser",
  format: "esm",
  write: false,
  nodePaths: [join(app, "node_modules")],
  target: "es2022",
});
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  await page.route("**/*", (route) =>
    route.fulfill(
      route.request().url().endsWith(".js")
        ? { contentType: "text/javascript", body: outputFiles[0].text }
        : {
            contentType: "text/html",
            body: '<!doctype html><meta charset="utf-8"><script type="module" src="/campus.js"></script>',
          },
    ),
  );
  await page.goto("http://campus.localhost/");
  const { data, mask } = await page.evaluate(() => {
    const { canvas, depth } = window.drawCampus();
    return { data: canvas.toDataURL("image/webp", 0.923), mask: depth.toDataURL("image/png") };
  });
  if (errors.length || !data.startsWith("data:image/webp;base64,"))
    throw Error("Unable to bake campus");
  const bytes = Buffer.from(data.split(",")[1], "base64");
  const output = join(app, "public", "campus");
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, "finplay-park.webp"), bytes);
  const depth = Buffer.from(mask.split(",")[1], "base64");
  writeFileSync(join(output, "finplay-depth.png"), depth);
  console.log("Campus baked:", bytes.length, "+", depth.length, "bytes");
} finally {
  await browser.close();
}
