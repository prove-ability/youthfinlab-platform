import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const asset = (file) =>
  readFileSync("dist/cloudflare-live/assets/" + file, "utf8");
assert.match(asset("robots.txt"), /Allow: \//);
assert.doesNotMatch(asset("_headers"), /noindex/);
assert.doesNotMatch(asset("index.html"), /name="robots" content="noindex/);
const calls = [];
globalThis.fetch = async (url) => {
  calls.push(new URL(url).hostname);
  return Response.json({ id: "test" });
};
const env = {
  NOTION_API_KEY: "test",
  NOTION_DATABASE_ID: "test",
  SLACK_WEBHOOK_URL: "https://mock.invalid/webhook",
};
Object.assign(process.env, env);
const { default: worker } = await import("../dist/live-test/live.js");
const url = "https://www.youthfinlab.com/api/education-inquiry";
const post = () =>
  new Request(url, {
    method: "POST",
    body: JSON.stringify({
      name: "test",
      organization: "test",
      phoneNumber: "test",
      target: "test",
      details: "test",
      budget: "test",
    }),
  });
assert.equal((await worker.fetch(new Request(url), env)).status, 405);
assert.equal((await worker.fetch(post(), {})).status, 503);
assert.equal(
  (
    await worker.fetch(
      new Request("https://preview.invalid/api/education-inquiry", {
        method: "POST",
      }),
      env
    )
  ).status,
  403
);
assert.equal(
  await (
    await worker.fetch(
      new Request(
        "https://www.youthfinlab.com/naver2f3493dfa37c34f5bc9f90bf8ee78c42.html"
      ),
      env
    )
  ).text(),
  readFileSync(
    "public/naver2f3493dfa37c34f5bc9f90bf8ee78c42.html",
    "utf8"
  ).trim()
);
assert.deepEqual(calls, []);
assert.equal((await worker.fetch(post(), env)).status, 200);
assert.deepEqual(calls, ["api.notion.com", "mock.invalid"]);
console.log("PASS production indexing and mocked inquiry delivery");
