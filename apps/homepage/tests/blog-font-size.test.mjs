import test from "node:test";
import assert from "node:assert/strict";
import { parsePostBody } from "../scripts/blog-content.mjs";
import { addSizesOnly } from "../scripts/refresh-blog-font-sizes.mjs";
const body = (text) =>
  '<div class="se-main-container"><div class="se-component se-text"><p class="se-text-paragraph">' +
  text +
  "</p></div></div>";
test("preserves mixed author sizes and nested bold/links, imports no arbitrary CSS", () => {
  const parsed = parsePostBody(
    body(
      '<span class="se-fs-fs15">본문</span><span class="se-fs-fs24"><b>제목</b><a href="https://example.com">링크</a></span><span style="font-size:18pt;color:red;background:url(https://example.com)">직접</span>'
    )
  );
  assert.deepEqual(
    parsed.blocks[0].parts.map((p) => p.fontSize),
    [15, 24, 24, 24]
  );
  assert.equal(parsed.blocks[0].parts[1].bold, true);
  assert.equal(parsed.blocks[0].parts[2].href, "https://example.com/");
  assert.ok(!JSON.stringify(parsed).includes("color"));
});
test("resolves body, quotation and citation defaults", () => {
  const parsed = parsePostBody(
    body('<span class="se-fs-">본문</span>').replace(
      "</div></div>",
      '</div><div class="se-component se-quotation"><div class="se-quote"><p class="se-text-paragraph"><span class="se-fs-">인용</span></p></div><div class="se-cite"><p class="se-text-paragraph"><span class="se-fs-">출처</span></p></div></div></div>'
    )
  );
  assert.equal(parsed.blocks[0].parts[0].fontSize, 15);
  assert.deepEqual(
    parsed.blocks[1].paragraphs.map((p) => p[0].fontSize),
    [19, 13]
  );
});
test("rejects unknown editor sizes and ignores unsafe or unreasonable CSS", () => {
  assert.throws(
    () => parsePostBody(body('<span class="se-fs-fs999">글</span>')),
    /Unknown/
  );
  for (const style of [
    "font-size:0px",
    "font-size:999px",
    "font-size:var(--unsafe)",
    "font-size:expression(alert(1))",
  ]) {
    assert.equal(
      parsePostBody(body('<span style="' + style + '">글</span>')).blocks[0]
        .parts[0].fontSize,
      undefined
    );
  }
});
test("font-only refresh refuses changed text and preserves original snapshot", () => {
  const previous = parsePostBody(body("원문"));
  const next = structuredClone(previous);
  next.blocks[0].parts[0].fontSize = 15;
  assert.deepEqual(addSizesOnly(previous, next), next);
  next.blocks[0].parts[0].text = "변경";
  assert.throws(() => addSizesOnly(previous, next), /refused/);
  assert.equal(previous.blocks[0].parts[0].text, "원문");
});
