import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = new URL(process.argv[2]).origin;
if (base.endsWith(".workers.dev")) {
  for (const path of ["/api/blog", "/api/naver-blog"]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, path);
    const posts = await res.json();
    assert.ok(posts.length > 0 && posts[0].title, path);
    console.log("PASS", path, posts.length);
  }
  const robots = await fetch(base + "/robots.txt");
  assert.match(await robots.text(), /Disallow: \/\s*$/);
  const gate = await fetch(base + "/api/education-inquiry", {
    redirect: "manual",
  });
  assert.equal(gate.status, 503);
  assert.deepEqual(await gate.json(), { success: false, preview: true });
  const prefetch = await fetch(
    base + "/blog/topics/workplace/__next.blog.topics.txt"
  );
  assert.equal(prefetch.status, 200);
  const markup = await (await fetch(base + "/blog")).text();
  const thumbs = [...markup.matchAll(/src="(\/thumbs\/[a-f0-9]+\.webp)"/g)];
  assert.ok(thumbs.length > 0);
  const image = await fetch(base + thumbs[0][1]);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/webp");
  assert.match(image.headers.get("cache-control"), /immutable/);
  console.log("PASS preview protections and static assets", thumbs.length);
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      colorScheme: width === 390 ? "dark" : "light",
    });
    page.setDefaultTimeout(13000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) =>
      r.request().method() === "GET" ? r.continue() : r.abort()
    );
    page.on("response", (r) => {
      if (new URL(r.url()).origin === base && r.status() >= 400)
        errors.push(r.status() + " " + r.url());
    });
    const home = await page.goto(base, { waitUntil: "load" });
    assert.equal(home.status(), 200);
    if (base.endsWith(".workers.dev"))
      assert.match(home.headers()["x-robots-tag"], /noindex/);
    if (base === "https://www.youthfinlab.com")
      await page.getByRole("button", { name: "거부", exact: true }).click();
    assert.ok(
      await page.locator('a[href*="instagram.com/youthfinlab"]').count()
    );
    if (width === 390)
      await page.getByRole("button", { name: "메뉴 열기" }).click();
    await page.locator('nav a[href="/blog"]:visible').first().click();
    await page.waitForURL(base + "/blog");
    await page.getByRole("button", { name: "테마 변경" }).first().waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1
      )
    );
    const link = page.locator('main li a[href^="/blog/"]').first();
    await link.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelector("main li img")?.naturalWidth > 0
    );
    await link.click();
    await page.locator("article").first().waitFor();
    const photo = page.locator("article img").first();
    if (await photo.count()) {
      await photo.scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () => document.querySelector("article img").naturalWidth > 0
      );
    }
    assert.ok(await page.locator('article a[href*="blog.naver.com"]').count());
    await page.locator('footer a[href="/education-inquiry"]').click();
    await page.locator("#name").waitFor();
    assert.equal(new URL(page.url()).origin, base);
    assert.equal(
      await page.locator("form button[type=submit]").isEnabled(),
      !base.endsWith(".workers.dev")
    );
    assert.deepEqual(errors, []);
    console.log("PASS", base, width);
    await page.close();
  }
} finally {
  await browser.close();
}
