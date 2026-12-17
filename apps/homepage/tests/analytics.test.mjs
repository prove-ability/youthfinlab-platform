import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function load(file, imports = {}) {
  const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const result = {};
  new Function("exports", "require", js)(result, (key) => {
    assert.ok(Object.hasOwn(imports, key), key);
    return imports[key];
  });
  return result;
}
const attr = load("lib/attribution.ts");
const { classify, parseVisit } = attr;
test("known campaigns and referral domains map to distinct channels", () => {
  for (const [url, source] of [
    ["https://m.blog.naver.com/post", "naver_blog"],
    ["https://search.naver.com/", "naver"],
    ["https://www.google.co.kr/", "google"],
    ["https://l.instagram.com/", "instagram"],
    ["https://google.com.evil.org", "referral"],
    ["", "direct"],
  ]) {
    assert.equal(classify("", url, "/").source, source);
  }
  assert.deepEqual(
    classify(
      "?utm_source=instagram&utm_campaign=profile&utm_medium=private",
      "https://google.com",
      "/blog"
    ),
    {
      source: "instagram",
      medium: "social",
      campaign: "profile",
      landing: "/blog",
    }
  );
});
test("discard unknown parameters, untrusted URLs and visitor input", () => {
  const v = classify(
    "?utm_source=constructor&utm_campaign=personal&phone=private",
    "https://unknown.example/secret",
    "/"
  );
  assert.deepEqual(v, {
    source: "referral",
    medium: "referral",
    landing: "/",
    campaign: "",
  });
  for (const key of Object.keys(v))
    assert.equal(parseVisit({ ...v, [key]: "private" }, ["/"]), null);
  assert.deepEqual(parseVisit({ ...v, extra: "secret" }, ["/"]), v);
});
const visit = classify(
  "?utm_source=naver_blog&utm_campaign=school",
  "",
  "/blog"
);
function api(save) {
  return load("app/api/education-inquiry/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/notion": { addToNotionDatabase: save },
    "@/lib/attribution": attr,
    "@/lib/public-paths": { publicPaths: ["/blog"] },
  }).POST;
}
test("failed save is not a lead, Slack failure after a save stays successful", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  const req = { json: async () => ({ visit }) };
  assert.equal((await api(async () => null)(req)).status, 500);
  let label;
  const response = await api(async (_, value) => {
    label = value;
    return { id: "saved" };
  })(req);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(label, "naver_blog / referral · school · /blog");
});
test("no analytics consent leaves the normal inquiry unchanged", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => Response.json({}));
  let label = "unset";
  await api(async (_, value) => {
    label = value;
    return { id: "saved" };
  })({ json: async () => ({}) });
  assert.equal(label, undefined);
});

test("visitor labels are allowlisted and fail safely", () => {
  const a = load("lib/analytics.ts", { "./attribution": attr });
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    for (const key of [
      null,
      "external",
      "internal_01",
      "internal_02",
      "test",
      "constructor",
      "private@example.org",
    ]) {
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: { getItem: () => key },
      });
      assert.equal(
        a.visitorType(),
        ["internal_01", "internal_02", "test"].includes(key) ? key : "external"
      );
    }
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw Error("blocked");
      },
    });
    assert.equal(a.visitorType(), "external");
  } finally {
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
    else delete globalThis.localStorage;
  }
});
