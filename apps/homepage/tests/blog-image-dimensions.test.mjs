import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  completeImageDimensions,
  hasDimensions,
} from "../scripts/blog-image-dimensions.mjs";
import { parsePostBody } from "../scripts/blog-content.mjs";

test("all archived article images reserve a positive aspect ratio", async () => {
  const archive = JSON.parse(
    await readFile(
      new URL("../data/blog-content.json", import.meta.url),
      "utf8"
    )
  );
  for (const [id, article] of Object.entries(archive)) {
    for (const block of article.blocks.filter((b) => b.type === "image")) {
      assert.ok(hasDimensions(block), `${id}: ${block.src}`);
    }
  }
});
test("probe only missing dimensions, deduplicate images and preserve existing data", async () => {
  const original = {
    blocks: [
      { type: "image", src: "a", width: 300, height: 200 },
      { type: "image", src: "b", alt: "본문" },
      { type: "image", src: "b", href: "https://example.com" },
    ],
  };
  let calls = 0;
  const next = await completeImageDimensions(original, async () => {
    calls++;
    return { width: 800, height: 600 };
  });
  assert.equal(calls, 1);
  assert.deepEqual(next.blocks[0], original.blocks[0]);
  assert.equal(next.blocks[2].href, original.blocks[2].href);
  assert.equal(next.blocks[1].width, 800);
  assert.equal(original.blocks[1].width, undefined);
});
test("failed metadata collection cannot mutate the source snapshot", async () => {
  const content = { blocks: [{ type: "image", src: "a" }] };
  await assert.rejects(
    completeImageDimensions(content, async () => ({ width: 0, height: 10 }))
  );
  await assert.rejects(
    completeImageDimensions(content, async () => {
      throw Error("offline");
    })
  );
  assert.deepEqual(content, { blocks: [{ type: "image", src: "a" }] });
});
test("source HTML width and height are used when data attributes are absent", () => {
  const result = parsePostBody(
    '<div class="se-main-container"><div class="se-component se-text"><p class="se-text-paragraph">본문</p></div><div class="se-component se-image"><img class="se-image-resource" src="https://postfiles.pstatic.net/a.png" width="800" height="600"></div></div>'
  );
  assert.equal(result.blocks[1].width, 800);
  assert.equal(result.blocks[1].height, 600);
});
