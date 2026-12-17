import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
import { COMPANY } from "../../../packages/brand/src/index.ts";

const hashRecord = (post) =>
  createHash("sha256").update(JSON.stringify(post)).digest("hex");

function assertOriginalPostsPreserved(posts, originalRecords) {
  const records = new Map(posts.map((post) => [post.id, hashRecord(post)]));
  assert.equal(records.size, posts.length, "duplicate archive IDs");
  for (const [id, hash] of Object.entries(originalRecords)) {
    assert.equal(records.get(id), hash, `original archive post ${id}`);
  }
}

test("migration preserves original assets, archive, APIs and SEO identity", async () => {
  const manifest = JSON.parse(
    await fs.readFile(
      new URL(
        "../../../docs/homepage-migration/source-manifest.json",
        import.meta.url
      ),
      "utf8"
    )
  );
  // Explicitly approved homepage symbol restoration; all other migration guards remain.
  const approvedAssets = JSON.parse(
    await fs.readFile(
      new URL("./professional-brand-assets.json", import.meta.url),
      "utf8"
    )
  );
  const updatedFiles = {
    "app/sitemap.ts":
      "53b7d0f38f006c7fcd26a1f6b603957cf811fa4b7a9933b77ec5d713521d620e",
    "app/api/education-inquiry/route.ts":
      "5b6e2c0e064340b42f9d6ddcc0616e659a18e8bb8817e7c1cd4647381d2808f2",
    "lib/notion.ts":
      "bf645132ba6f1a39a8b2a8492e821e2760f759596314254c4da4cdab5d2d7a1c",
  };
  const files = Object.keys(manifest.files).filter((file) =>
    /^(public\/|data\/|app\/api\/|lib\/(brand|notion|blog-posts)\.ts$|app\/sitemap\.ts$)/.test(
      file
    )
  );
  assert.ok(files.length > 20);
  for (const file of files) {
    let bytes = await fs.readFile(new URL("../" + file, import.meta.url));
    if (file === "data/blog-posts.json") {
      assertOriginalPostsPreserved(JSON.parse(bytes), manifest.archiveRecords);
      continue;
    }
    if (/\.(tsx?|m?js|json|css|txt|svg|webmanifest)$/.test(file))
      bytes = Buffer.from(bytes.toString("utf8").replace(/\r\n/g, "\n"));
    // The approved Naver social link is additive; retain the original brand guard.
    if (file === "lib/brand.ts") {
      bytes = Buffer.from(
        bytes
          .toString("utf8")
          .replace('import { COMPANY } from "@repo/brand";\n\n', "")
          .replace(/\/\*\* 홈페이지 SEO 어댑터[^\n]*\n/, "")
          .replace(/COMPANY\.(\w+)/g, (_, key) => JSON.stringify(COMPANY[key]))
          .replace('  naverBlog: "https://blog.naver.com/youthfinlab",\n', "")
          .replace(
            "sameAs: [BRAND.instagram, BRAND.naverBlog]",
            "sameAs: [BRAND.instagram]"
          )
      );
    }
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      updatedFiles[file] ?? approvedAssets[file] ?? manifest.files[file],
      file
    );
  }
});

test("migration archive guard permits additions but rejects removal, edits and duplicates", () => {
  const original = { id: "original", slug: "original-url", title: "Original" };
  const baseline = { original: hashRecord(original) };
  assert.doesNotThrow(() =>
    assertOriginalPostsPreserved(
      [{ id: "new", slug: "new-url", title: "New" }, original],
      baseline
    )
  );
  assert.throws(() => assertOriginalPostsPreserved([], baseline));
  assert.throws(() =>
    assertOriginalPostsPreserved([{ ...original, slug: "renamed" }], baseline)
  );
  assert.throws(() =>
    assertOriginalPostsPreserved([{ ...original, title: "Edited" }], baseline)
  );
  assert.throws(() =>
    assertOriginalPostsPreserved([original, original], baseline)
  );
});
