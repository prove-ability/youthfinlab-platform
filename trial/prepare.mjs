import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const production = Boolean(process.env.YFL_PRODUCTION_WORKER);
const suffix = production ? "production" : "trial";
const workers = {
  "apps/admin": "yfl-admin-",
  "apps/stock-sim": "yfl-stock-",
  "apps/finance-sim": "yfl-finance-",
  "apps/metaverse": "yfl-metaverse-",
};
const target = process.env.YFL_PRODUCTION_WORKER ?? process.env.YFL_TRIAL_WORKER;
if (
  (production && process.env.YFL_TRIAL_WORKER) ||
  !(production ? Object.values(workers) : ["yfl-admin-", "yfl-stock-", "yfl-metaverse-"]).some(
    (prefix) => prefix + suffix === target,
  )
)
  throw Error("Use a disposable CI checkout");
for (const app of [".", ...Object.keys(workers)]) {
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
    const name = workers[app] + suffix;
    if (app === "apps/admin") {
      // The OpenNext package is only installed in these disposable builds.
      writeFileSync(app + "/cloudflare-context.ts", 'export { getCloudflareContext } from "@opennextjs/cloudflare";\n');
    }
    writeFileSync(
      app + "/open-next.config.ts",
      'import { defineCloudflareConfig } from "@opennextjs/cloudflare";\nexport default defineCloudflareConfig({});\n',
    );
    writeFileSync(
      app + "/wrangler.json",
      JSON.stringify({
        name,
        main: app === "apps/metaverse" ? "class-worker.mjs" : ".open-next/worker.js",
        ...(app === "apps/metaverse" ? {
          durable_objects: { bindings: [{ name: "FINPLAY_ROOMS", class_name: "FinplayRoom" }] },
          migrations: [{ tag: "finplay-v1", new_sqlite_classes: ["FinplayRoom"] }],
        } : app === "apps/admin" && production ? {
          durable_objects: { bindings: [{
            name: "FINPLAY_ROOMS", class_name: "FinplayRoom", script_name: workers["apps/metaverse"] + suffix,
          }] },
        } : {}),
        workers_dev: !production,
        preview_urls: false,
        compatibility_date: "2026-09-01",
        compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
        vars: { YFL_WORKER_TRIAL: "1" },
        assets: { directory: ".open-next/assets", binding: "ASSETS" },
        services: [{ binding: "WORKER_SELF_REFERENCE", service: name }],
        images: { binding: "IMAGES" },
        // Finplay transactions make multiple round trips to the production Neon primary.
        // Keep the placement hint in sync if the primary's AWS region changes.
        ...(production && app === "apps/metaverse"
          ? { placement: { region: "aws:ap-southeast-1" } }
          : {}),
        // next-themes and Stack serialize functions for inline scripts. Wrangler's
        // name-preservation helper lives in the Worker, outside those scripts.
        ...(app === "apps/admin" ? { keep_names: false } : {}),
        minify: true,
      }),
    );
  }
  writeFileSync(path, JSON.stringify(pkg, null, 2));
}
copyFileSync("trial/pnpm-lock.yaml", "pnpm-lock.yaml");
