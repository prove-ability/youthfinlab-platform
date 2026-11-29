import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  parsePostBody,
  collectBodies,
  safeLink,
} from "../scripts/blog-content.mjs";
const wrap = (s) => '<div class="se-main-container">' + s + "</div>";
const text =
  '<div class="se-component se-text"><p class="se-text-paragraph">본문 <b>강조</b><a href="https://example.com/">링크</a></p></div>';
test("body extraction preserves ordered text, emphasis, images and captions without active HTML", () => {
  const result = parsePostBody(
    wrap(
      text +
        '<div class="se-component se-image"><img class="se-image-resource" src="https://postfiles.pstatic.net/blur.jpg" data-lazy-src="https://postfiles.pstatic.net/full.jpg" alt="수업" onerror="alert(1)"></div>'
    )
  );
  assert.equal(
    result.blocks[0].parts.map((p) => p.text).join(""),
    "본문 강조링크"
  );
  assert.equal(result.blocks[0].parts[1].bold, true);
  assert.equal(result.blocks[1].src, "https://postfiles.pstatic.net/full.jpg");
  assert.ok(!JSON.stringify(result).includes("onerror"));
});
test("unsafe markup and URL schemes cannot become active content", () => {
  const result = parsePostBody(
    wrap(
      '<div class="se-component se-text"><script>alert(1)</script><p class="se-text-paragraph"><a href="javascript:alert(1)">안전한 글자</a><img src=x onerror="alert(1)"></p></div>'
    )
  );
  assert.deepEqual(result.blocks, [
    { type: "paragraph", parts: [{ text: "안전한 글자" }] },
  ]);
  assert.equal(safeLink("javascript:alert(1)"), undefined);
  assert.equal(safeLink("https://user:pass@example.com"), undefined);
  assert.throws(() => parsePostBody("<html>로그인</html>"));
  assert.throws(() =>
    parsePostBody(wrap(text + '<div class="se-component se-video"></div>'))
  );
});
test("failed fetch does not mutate existing snapshots; published source edits are not silently imported", async () => {
  const snapshot = {
    version: 1,
    blocks: [{ type: "paragraph", parts: [{ text: "기존 본문" }] }],
  };
  const existing = { 1: snapshot };
  let calls = 0;
  const posts = [{ id: "1" }, { id: "2" }];
  await assert.rejects(
    collectBodies(posts, existing, async () => {
      calls++;
      throw Error("offline");
    })
  );
  assert.equal(calls, 1);
  assert.deepEqual(existing, { 1: snapshot });
  const merged = await collectBodies(posts, existing, async () => wrap(text));
  assert.equal(merged["1"], snapshot);
  assert.ok(merged["2"]);
});
test("every published URL has persisted full content, independent of Naver availability", async () => {
  const posts = JSON.parse(
    await readFile(new URL("../data/blog-posts.json", import.meta.url), "utf8")
  );
  const content = JSON.parse(
    await readFile(
      new URL("../data/blog-content.json", import.meta.url),
      "utf8"
    )
  );
  for (const post of posts)
    assert.ok(
      content[post.id]?.blocks.some((b) => b.type === "paragraph"),
      post.id
    );
});
test("image-strip captions and table text survive extraction in source order", () => {
  const body = parsePostBody(
    wrap(
      text +
        '<div class="se-component se-imageStrip"><img class="se-image-resource" src="https://postfiles.pstatic.net/a.jpg"><img class="se-image-resource" src="https://postfiles.pstatic.net/b.jpg"><div class="se-caption"><p class="se-text-paragraph">수업 현장</p></div></div><div class="se-component se-table"><table><tr><td colspan="2"><p class="se-text-paragraph">첫째 줄</p><p class="se-text-paragraph">둘째 줄</p></td></tr></table></div>'
    )
  );
  assert.deepEqual(
    body.blocks.map((b) => b.type),
    ["paragraph", "image", "image", "table"]
  );
  assert.equal(body.blocks[2].caption, "수업 현장");
  assert.equal(body.blocks[3].rows[0][0].text, "첫째 줄\n둘째 줄");
  assert.equal(body.blocks[3].rows[0][0].colSpan, 2);
});
test("image buttons retain explicit destinations, while ordinary images remain image links", () => {
  const linked =
    '<div class="se-component se-image"><a href="#" data-linkdata=\'{"linkUse":"true","link":"https://www.youthfinlab.com/"}\'><img class="se-image-resource" src="https://postfiles.pstatic.net/banner.png"></a></div>';
  const body = parsePostBody(wrap(text + linked));
  assert.equal(body.blocks[1].href, "https://www.youthfinlab.com/");
  const unsafe = parsePostBody(
    wrap(
      text +
        linked.replace("https://www.youthfinlab.com/", "javascript:alert(1)")
    )
  );
  assert.equal(unsafe.blocks[1].href, undefined);
  const ordinary = parsePostBody(
    wrap(text + linked.replace('"true"', '"false"'))
  );
  assert.equal(ordinary.blocks[1].href, undefined);
});
