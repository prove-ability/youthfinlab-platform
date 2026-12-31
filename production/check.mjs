import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = process.argv[2];
const targets = {
  admin: "yfl-admin-production",
  "stock-sim": "yfl-stock-production",
  "finance-sim": "yfl-finance-production",
  metaverse: "yfl-metaverse-production",
};
assert.ok(Object.hasOwn(targets, app));
const config = JSON.parse(readFileSync("apps/" + app + "/wrangler.json"));
assert.equal(process.env.YFL_PRODUCTION_WORKER, targets[app]);
assert.equal(config.name, targets[app]);
assert.equal(config.workers_dev, false);
assert.equal(config.preview_urls, false);
assert.equal(config.route, undefined);
assert.equal(config.routes, undefined);
assert.deepEqual(config.vars, { YFL_WORKER_TRIAL: "1" });
assert.deepEqual(config.services, [{ binding: "WORKER_SELF_REFERENCE", service: targets[app] }]);
if (app === "admin") assert.deepEqual(config.durable_objects, { bindings: [
  { name: "FINPLAY_ROOMS", class_name: "FinplayRoom", script_name: targets.metaverse },
] });
