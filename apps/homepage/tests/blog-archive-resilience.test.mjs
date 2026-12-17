import { checkAdditions } from "../scripts/check-blog-additions.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareArchive } from "../scripts/sync-blog.mjs";
import { fetchPublicBody } from "../scripts/blog-source-fetch.mjs";

const FAILED_ID = "224508641513";
const makePost = (id, slug) => ({
  id,
  slug,
  title: slug,
  link: `https://blog.naver.com/youthfinlab/${id}`,
  description: "",
  pubDate: "2026-12-10T00:00:00.000Z",
});
const html = `
<div class="se-main-container">
  <div class="se-component se-text">
    <p class="se-text-paragraph">정상 본문</p>
  </div>
</div>
`;
const oldPost = makePost("100", "기존-게시글");
const failedPost = makePost(FAILED_ID, "실패-게시글");
const normalPost = makePost("200", "정상-게시글");
const oldBody = {
  version: 1,
  blocks: [{ type: "paragraph", parts: [{ text: "기존 본문" }] }],
};
const existingBodies = { [oldPost.id]: oldBody };
const timeout = () => new DOMException("Timed out", "TimeoutError");
const mockFetch = (request) => (post) =>
  fetchPublicBody(post, {
    request: () => request(post),
    wait: async () => {},
    warn: () => {},
  });

test("two timeouts defer only the failed new post", async () => {
  const calls = [];
  const result = await prepareArchive(
    [oldPost],
    [failedPost, normalPost],
    existingBodies,
    mockFetch(async (post) => {
      calls.push(post.id);
      if (post.id === FAILED_ID) throw timeout();
      return new Response(html);
    })
  );
  assert.deepEqual(calls, [FAILED_ID, FAILED_ID, normalPost.id]);
  assert.equal(result.deferred.length, 1);
  assert.equal(result.deferred[0].id, FAILED_ID);
  assert.deepEqual(result.posts, [oldPost, normalPost]);
  assert.ok(result.bodies[normalPost.id]);
  assert.ok(!Object.hasOwn(result.bodies, FAILED_ID));
  assert.deepEqual(result.bodies[oldPost.id], oldBody);
  assert.deepEqual(existingBodies, { [oldPost.id]: oldBody });
});

test("existing URLs, titles and snapshots remain unchanged", async () => {
  const result = await prepareArchive(
    [oldPost],
    [{ ...oldPost, title: "edited", slug: "edited" }],
    existingBodies,
    async () => assert.fail("existing snapshot must not be fetched")
  );
  assert.deepEqual(result.posts, [oldPost]);
  assert.deepEqual(result.bodies, existingBodies);
});

test("a deferred post can be collected on a later RSS run", async () => {
  const first = await prepareArchive(
    [oldPost],
    [failedPost],
    existingBodies,
    mockFetch(async () => {
      throw timeout();
    })
  );
  assert.deepEqual(first.posts, [oldPost]);
  assert.deepEqual(first.bodies, existingBodies);
  assert.equal(first.deferred.length, 1);
  const next = await prepareArchive(
    first.posts,
    [failedPost],
    first.bodies,
    async () => html
  );
  assert.equal(next.deferred.length, 0);
  assert.ok(next.bodies[FAILED_ID]);
  assert.deepEqual(next.posts, [oldPost, failedPost]);
});

test("body parsing errors remain fatal", async () => {
  await assert.rejects(
    prepareArchive(
      [oldPost],
      [normalPost],
      existingBodies,
      async () => "<html>Invalid</html>"
    ),
    /Public article body not found/
  );
});

test("unexpected errors remain fatal", async () => {
  await assert.rejects(
    prepareArchive([oldPost], [normalPost], existingBodies, async () => {
      throw new TypeError("Unexpected bug");
    }),
    /Unexpected bug/
  );
});

test("permanent source errors remain fatal without retry", async () => {
  for (const status of [403, 404, 429]) {
    let calls = 0;
    await assert.rejects(
      prepareArchive(
        [oldPost],
        [normalPost],
        existingBodies,
        mockFetch(async () => {
          calls++;
          return new Response(null, { status });
        })
      ),
      new RegExp("HTTP " + status)
    );
    assert.equal(calls, 1);
  }
});

test("an existing post cannot be silently dropped when its body is missing", async () => {
  await assert.rejects(
    prepareArchive(
      [oldPost],
      [],
      {},
      mockFetch(async () => {
        throw timeout();
      })
    ),
    /Missing archived body: 100/
  );
});

test("automatic publication permits only complete additions", () => {
  const before = { posts: [oldPost], content: { 100: oldBody } };
  const after = {
    posts: [normalPost, oldPost],
    content: { 100: oldBody, 200: oldBody },
  };
  checkAdditions(before, after);
  for (const mutate of [
    (a) => a.posts.pop(),
    (a) => (a.posts[1].slug = "changed"),
    (a) => (a.content[100] = { blocks: [{}] }),
    (a) => delete a.content[200],
    (a) => (a.content[200] = { blocks: [] }),
    (a) => (a.posts[0].link = "https://example.com/200"),
  ]) {
    const copy = structuredClone(after);
    mutate(copy);
    assert.throws(() => checkAdditions(before, copy));
  }
});
