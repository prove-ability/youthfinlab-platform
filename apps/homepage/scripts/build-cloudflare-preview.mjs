import { thumbnails, staticFiles } from "./preview-assets.mjs";
import {
  rmSync,
  cpSync,
  writeFileSync,
  readFileSync,
  mkdtempSync,
  symlinkSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const scratch = mkdtempSync(join(tmpdir(), "youthfinlab-preview-"));
try {
  for (const file of [
    "app",
    "components",
    "data",
    "lib",
    "public",
    "utils",
    "tsconfig.json",
    "tailwind.config.ts",
    "postcss.config.mjs",
    "package.json",
  ]) {
    cpSync(file, join(scratch, file), {
      recursive: true,
      filter: (src) => src.replaceAll("\\", "/") !== "app/api",
    });
  }
  symlinkSync(
    resolve("node_modules"),
    join(scratch, "node_modules"),
    "junction"
  );
  writeFileSync(
    join(scratch, "next.config.mjs"),
    'export default {output:"export", images:{unoptimized:true}}'
  );
  const map = join(scratch, "app/sitemap.ts");
  writeFileSync(
    map,
    readFileSync(map, "utf8") + '\nexport const dynamic="force-static";\n'
  );
  await thumbnails(scratch);
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (key.startsWith("NEXT_PUBLIC_") || /^(NOTION_|SLACK_)/.test(key))
      delete env[key];
  env.NEXT_PUBLIC_CF_PREVIEW = "1";
  execFileSync(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "build", "--webpack"],
    { cwd: scratch, stdio: "inherit", env }
  );
  const dest = resolve("dist/cloudflare");
  mkdirSync(dest, { recursive: true });
  rmSync(join(dest, "assets"), { recursive: true, force: true });
  cpSync(join(scratch, "out"), join(dest, "assets"), { recursive: true });
  staticFiles(join(dest, "assets"));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
