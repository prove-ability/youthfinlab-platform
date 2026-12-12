import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "cheerio";
import { assertCanonical } from "../scripts/assert-canonical.mjs";

const origin = "https://www.youthfinlab.com";
const tag = (href) => '<link rel="canonical" href="' + href + '">';
const page = (tags) => load("<html><head>" + tags + "</head><body></body></html>");

test("canonical matches the exact route including Korean slugs", () => {
  assertCanonical(page(tag(origin)), "/");
  assertCanonical(page(tag(origin + "/blog")), "/blog");
  const path = "/blog/" + encodeURIComponent("금융-교육");
  assertCanonical(page(tag(origin + path)), path);
  assertCanonical(page(tag(origin + "/blog/금융-교육")), path);
});

test("rejects wrong routes, hosts, query strings, fragments and duplicate tags", () => {
  for (const href of [
    origin, origin + "/recruit", origin + "/blog/",
    origin + "/blog?utm_source=test", origin + "/blog#section",
    origin + ".example.com/blog", "http://www.youthfinlab.com/blog",
    "https://youthfinlab.com/blog", "/blog",
  ]) {
    assert.throws(() => assertCanonical(page(tag(href)), "/blog"), href);
  }
  assert.throws(() => assertCanonical(page(""), "/blog"));
  assert.throws(() => assertCanonical(page(tag(origin + "/blog").repeat(2)), "/blog"));
});
