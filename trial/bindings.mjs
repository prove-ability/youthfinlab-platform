import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const [app, path] = process.argv.slice(2);
const names = { "stock-sim": "yfl-stock-trial", admin: "yfl-admin-trial" };
assert.ok(Object.hasOwn(names, app));
const config = JSON.parse(readFileSync("apps/" + app + "/wrangler.json"));
assert.equal(config.name, names[app]);
assert.equal(process.env.YFL_TRIAL_WORKER, config.name);
assert.equal(config.routes, undefined);
assert.equal(config.route, undefined);
assert.equal(config.workers_dev, true);
const { TRIAL_DATABASE_URL, TRIAL_STACK_SECRET_SERVER_KEY } = process.env;
const db = new URL(TRIAL_DATABASE_URL);
assert.ok(["postgres:", "postgresql:"].includes(db.protocol));
assert.ok(
  db.hostname.endsWith(".neon.tech") && db.pathname === "/stock_trial",
  "Use isolated stock_trial database",
);
const bindings = { DATABASE_URL: TRIAL_DATABASE_URL };
if (app === "admin") {
  assert.ok(TRIAL_STACK_SECRET_SERVER_KEY);
  bindings.STACK_SECRET_SERVER_KEY = TRIAL_STACK_SECRET_SERVER_KEY;
}
writeFileSync(path, JSON.stringify(bindings), { mode: 0o600 });
