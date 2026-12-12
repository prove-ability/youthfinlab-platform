import assert from "node:assert/strict";

const canonicalOrigin = "https://www.youthfinlab.com";

export function assertCanonical($, path) {
  const links = $('link[rel="canonical"]');
  assert.equal(links.length, 1, path + " canonical count");
  assert.equal($('head link[rel="canonical"]').length, 1, path + " canonical location");
  const href = links.attr("href");
  assert.ok(href, path + " canonical href");
  assert.equal(new URL(href).href, new URL(path, canonicalOrigin).href,
    path + " canonical URL mismatch");
}
