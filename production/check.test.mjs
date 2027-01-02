import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test("only production Finplay explicitly clears regional placement and all room bindings stay isolated", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "yfl-placement-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const apps = ["admin", "stock-sim", "finance-sim", "metaverse"];
  mkdirSync(join(cwd, "trial"));
  writeFileSync(join(cwd, "trial", "pnpm-lock.yaml"), "");
  for (const dir of [cwd, ...apps.map((app) => join(cwd, "apps", app))]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), '{"dependencies":{},"devDependencies":{}}');
    writeFileSync(join(dir, "tsconfig.json"), '{"compilerOptions":{}}');
  }
  for (const production of [true, false]) {
    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("../trial/prepare.mjs", import.meta.url))],
      {
        cwd,
        env: {
          ...process.env,
          YFL_PRODUCTION_WORKER: production ? "yfl-metaverse-production" : undefined,
          YFL_TRIAL_WORKER: production ? undefined : "yfl-metaverse-trial",
        },
      },
    );
    assert.equal(result.status, 0, result.stderr?.toString());
    for (const app of apps) {
      const config = JSON.parse(readFileSync(join(cwd, "apps", app, "wrangler.json"), "utf8"));
      const classroom = app === "metaverse";
      assert.deepEqual(config.placement, production && classroom ? { mode: "off" } : undefined, config.name);
      if (classroom) {
        assert.deepEqual(config.services, [{
          binding: "WORKER_SELF_REFERENCE", service: production ? "yfl-metaverse-production" : "yfl-metaverse-trial",
        }]);
        assert.deepEqual(config.assets, { directory: ".open-next/assets", binding: "ASSETS" });
      }
      assert.equal(config.main, classroom ? "class-worker.mjs" : ".open-next/worker.js");
      assert.deepEqual(config.durable_objects, classroom
        ? { bindings: [{ name: "FINPLAY_ROOMS", class_name: "FinplayRoom" }] }
        : app === "admin" && production ? { bindings: [{
          name: "FINPLAY_ROOMS", class_name: "FinplayRoom", script_name: "yfl-metaverse-production",
        }] } : undefined);
      assert.deepEqual(config.migrations, classroom
        ? [{ tag: "finplay-v1", new_sqlite_classes: ["FinplayRoom"] }]
        : undefined);
    }
  }
});

for (const app of ["admin", "stock-sim", "finance-sim", "metaverse"]) {
  test(app + " production deployment isolation", (t) => {
    const cwd = mkdtempSync(join(tmpdir(), "yfl-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const dir = join(cwd, "apps", app);
    mkdirSync(dir, { recursive: true });
    const name = "yfl-" + app.replace("-sim", "") + "-production";
    const config = {
      name, workers_dev: false, preview_urls: false,
      vars: { YFL_WORKER_TRIAL: "1" },
      services: [{ binding: "WORKER_SELF_REFERENCE", service: name }],
      ...(app === "admin" ? { durable_objects: { bindings: [
        { name: "FINPLAY_ROOMS", class_name: "FinplayRoom", script_name: "yfl-metaverse-production" },
      ] } } : {}),
    };
    function run(overrides) {
      writeFileSync(join(dir, "wrangler.json"), JSON.stringify({ ...config, ...overrides }));
      return spawnSync(process.execPath, [fileURLToPath(new URL("./check.mjs", import.meta.url)), app],
        { cwd, env: { ...process.env, YFL_PRODUCTION_WORKER: name } }).status;
    }
    assert.equal(run({}), 0);
    if (app === "admin") assert.equal(run({ durable_objects: { bindings: [
      { name: "FINPLAY_ROOMS", class_name: "FinplayRoom", script_name: "yfl-metaverse-trial" },
    ] } }), 1);
    for (const bad of [{ name: "yfl-admin-trial" }, { workers_dev: true }, { routes: ["*"] },
      { services: [] }, { vars: { DATABASE_URL: "dummy" } }]) assert.equal(run(bad), 1);
  });
}
