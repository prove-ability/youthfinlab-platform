import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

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
    };
    function run(overrides) {
      writeFileSync(join(dir, "wrangler.json"), JSON.stringify({ ...config, ...overrides }));
      return spawnSync(process.execPath, [fileURLToPath(new URL("./check.mjs", import.meta.url)), app],
        { cwd, env: { ...process.env, YFL_PRODUCTION_WORKER: name } }).status;
    }
    assert.equal(run({}), 0);
    for (const bad of [{ name: "yfl-admin-trial" }, { workers_dev: true }, { routes: ["*"] },
      { services: [] }, { vars: { DATABASE_URL: "dummy" } }]) assert.equal(run(bad), 1);
  });
}
