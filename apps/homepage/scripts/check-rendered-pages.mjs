import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { load } from "cheerio";

const origin = new URL(process.argv[2] || "http://127.0.0.1:14365");
const posts = JSON.parse(
  await readFile(new URL("../data/blog-posts.json", import.meta.url), "utf8")
);
for (const path of [
  "/",
  "/blog",
  "/blog/" + encodeURIComponent(posts[0].slug),
]) {
  const response = await fetch(new URL(path, origin));
  assert.equal(response.status, 200, path);
  const $ = load(await response.text());
  assert.equal($("main").length, 1, path + " main landmark");
  assert.equal($("h1").length, 1, path + " page title");
  assert.ok(
    $('head meta[name="description"]').attr("content"),
    path + " initial metadata"
  );
  assert.ok(
    $('head link[rel="canonical"]')
      .attr("href")
      ?.startsWith("https://www.youthfinlab.com"),
    path
  );
  if (path === "/blog") {
    assert.equal(
      $("main ul > li").length,
      posts.length,
      "all archived posts rendered without client fetch"
    );
    assert.equal($("main h2").length, posts.length, "sequential post headings");
  } else if (path.startsWith("/blog/")) {
    for (const image of $("article img").toArray()) {
      assert.ok(
        Number($(image).attr("width")) > 0 &&
          Number($(image).attr("height")) > 0,
        "image reserves space"
      );
    }
  }
  console.log("PASS", path);
}
assert.equal(
  (await fetch(new URL("/blog/nonexistent-lighthouse-check", origin))).status,
  404
);
console.log("PASS unknown article returns 404");
