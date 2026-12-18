import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
if (
  !["yfl-admin-trial", "yfl-stock-trial"].includes(process.env.YFL_TRIAL_WORKER)
)
  throw Error("Use a disposable CI checkout");
for (const app of [".", "apps/admin", "apps/stock-sim"]) {
  const path = app + "/package.json";
  const pkg = JSON.parse(readFileSync(path));
  pkg.dependencies.next = "16.5.3";
  if (app !== ".") {
    Object.assign(pkg.devDependencies, {
      "@opennextjs/cloudflare": "1.21.1",
      wrangler: "4.176.0",
    });
    const tsPath = app + "/tsconfig.json";
    const ts = JSON.parse(readFileSync(tsPath));
    Object.assign(ts.compilerOptions, {
      declaration: false,
      declarationMap: false,
    });
    writeFileSync(tsPath, JSON.stringify(ts, null, 2));
    const name = app.endsWith("admin") ? "yfl-admin-trial" : "yfl-stock-trial";
    writeFileSync(
      app + "/open-next.config.ts",
      'import { defineCloudflareConfig } from "@opennextjs/cloudflare";\nexport default defineCloudflareConfig({});\n',
    );
    writeFileSync(
      app + "/wrangler.json",
      JSON.stringify({
        name,
        main: ".open-next/worker.js",
        workers_dev: true,
        preview_urls: false,
        compatibility_date: "2026-09-01",
        compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
        vars: { YFL_WORKER_TRIAL: "1" },
        assets: { directory: ".open-next/assets", binding: "ASSETS" },
        services: [{ binding: "WORKER_SELF_REFERENCE", service: name }],
        images: { binding: "IMAGES" },
        minify: true,
      }),
    );
  }
  writeFileSync(path, JSON.stringify(pkg, null, 2));
}
copyFileSync("trial/pnpm-lock.yaml", "pnpm-lock.yaml");
