import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { sourceId } from "./sync-blog.mjs";

export function checkAdditions(before, after) {
  const byId = new Map(after.posts.map((p) => [p.id, p]));
  assert.equal(byId.size, after.posts.length);
  for (const post of before.posts) {
    assert.deepEqual(byId.get(post.id), post);
    assert.deepEqual(after.content[post.id], before.content[post.id]);
  }
  assert.deepEqual(Object.keys(after.content).sort(), [...byId.keys()].sort());
  for (const post of after.posts) {
    assert.equal(sourceId(post.link), post.id);
    assert.ok(after.content[post.id].blocks.length > 0);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const read = (fromHead) => {
    const load = (name) => {
      const file = "data/blog-" + name + ".json";
      return JSON.parse(
        fromHead
          ? execFileSync("git", ["show", "HEAD:apps/homepage/" + file], {
              maxBuffer: 64 * 1024 * 1024,
            })
          : readFileSync(file)
      );
    };
    return { posts: load("posts"), content: load("content") };
  };
  checkAdditions(read(true), read(false));
}
