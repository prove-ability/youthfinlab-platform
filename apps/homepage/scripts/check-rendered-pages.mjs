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

const site = "https://www.youthfinlab.com";
const xml = load(await (await fetch(new URL("/sitemap.xml", origin))).text(), {
  xmlMode: true,
});
const urls = xml("loc")
  .map((_, e) => xml(e).text())
  .get();
assert.equal(new Set(urls).size, posts.length + 10);
const descriptions = new Set();
for (const url of urls) {
  const expected = new URL(url);
  assert.equal(expected.origin, site);
  const response = await fetch(new URL(expected.pathname, origin), {
    redirect: "manual",
  });
  assert.equal(response.status, 200, url);
  const $ = load(await response.text());
  const canonical = $('head link[rel="canonical"]');
  assert.equal(canonical.length, 1, url);
  assert.equal(new URL(canonical.attr("href")).href, expected.href, url);
  assert.equal(
    new URL($('meta[property="og:url"]').attr("content")).href,
    expected.href,
    url
  );
  assert.doesNotMatch($("meta[name=robots]").attr("content") || "", /noindex/i);
  const desc = $("meta[name=description]").attr("content");
  assert.ok(desc, url);
  if (
    !expected.pathname.startsWith("/blog/") ||
    expected.pathname.startsWith("/blog/topics/")
  ) {
    assert.ok(!descriptions.has(desc), url);
    descriptions.add(desc);
    continue;
  }
  const post = posts.find(
    (p) => "/blog/" + encodeURIComponent(p.slug) === expected.pathname
  );
  const [article, trail] = JSON.parse(
    $('main script[type="application/ld+json"]').text()
  )["@graph"];
  assert.equal(article["@type"], "BlogPosting");
  assert.equal(article.headline, post.title);
  assert.equal(article.datePublished, post.pubDate);
  assert.equal(article.url, expected.href);
  assert.equal(article.description, desc);
  assert.equal(trail["@type"], "BreadcrumbList");
  assert.deepEqual(
    trail.itemListElement.map((i) => i.item),
    $('nav[aria-label="현재 위치"] a')
      .map((_, el) => new URL($(el).attr("href"), site).href)
      .get()
  );
  assert.equal(trail.itemListElement.at(-1).item, expected.href);
}
console.log("PASS SEO", urls.length, "URLs");

const feed = await fetch(new URL("/rss.xml", origin));
assert.equal(feed.status, 200);
assert.match(feed.headers.get("content-type"), /application\/rss\+xml/);
const rss = load(await feed.text(), { xml: true });
const entries = rss("rss > channel > item");
assert.equal(entries.length, posts.length);
const expected = new Map(
  posts.map((p) => [
    "https://www.youthfinlab.com/blog/" + encodeURIComponent(p.slug),
    p,
  ])
);
for (const item of entries.toArray()) {
  const field = (name) => rss(item).children(name).text();
  const url = field("link"),
    post = expected.get(url);
  assert.ok(post, url);
  assert.equal(field("guid"), url);
  assert.equal(field("title"), post.title);
  assert.equal(field("description"), post.description);
  assert.equal(field("pubDate"), new Date(post.pubDate).toUTCString());
  expected.delete(url);
}
const blogHead = load(await (await fetch(new URL("/blog", origin))).text());
assert.equal(
  blogHead('link[type="application/rss+xml"]').attr("href"),
  "https://www.youthfinlab.com/rss.xml"
);
console.log("PASS RSS", entries.length);
