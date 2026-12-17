import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchPublicBody } from "./blog-source-fetch.mjs";

const post = { id: "123456789" };
const timeout = () => new DOMException("Timed out", "TimeoutError");

test("a timeout retries once with a fresh deadline, then returns the article", async () => {
  const calls = [];
  const pauses = [];
  const warnings = [];
  const body = await fetchPublicBody(post, {
    request: async (url, opts) => {
      calls.push(opts);
      assert.equal(url, "https://m.blog.naver.com/youthfinlab/123456789");
      assert.equal(opts.redirect, "error");
      if (calls.length === 1) throw timeout();
      return new Response("article");
    },
    wait: async (ms) => pauses.push(ms),
    warn: (line) => warnings.push(line),
  });
  assert.equal(body, "article");
  assert.equal(calls.length, 2);
  assert.notEqual(calls[0].signal, calls[1].signal);
  assert.deepEqual(pauses, [750]);
  assert.match(warnings[0], /123456789: timeout \(attempt 1\/2\)/);
});

test("two timeouts stop without a third request and identify the article", async () => {
  let calls = 0;
  await assert.rejects(
    fetchPublicBody(post, {
      request: async () => {
        calls++;
        throw timeout();
      },
      wait: async () => {},
      warn: () => {},
    }),
    /123456789: timeout \(attempt 2\/2\)/
  );
  assert.equal(calls, 2);
});

test("body-stream timeout also retries", async () => {
  let calls = 0;
  const body = await fetchPublicBody(post, {
    request: async () => {
      calls++;
      if (calls === 1)
        return {
          ok: true,
          text: async () => {
            throw timeout();
          },
        };
      return new Response("complete");
    },
    wait: async () => {},
    warn: () => {},
  });
  assert.equal(body, "complete");
  assert.equal(calls, 2);
});

test("403, 404 and rate limits do not retry", async () => {
  for (const status of [403, 404, 429]) {
    let calls = 0;
    await assert.rejects(
      fetchPublicBody(post, {
        request: async () => {
          calls++;
          return new Response(null, { status });
        },
        wait: async () => assert.fail("permanent errors should not retry"),
      }),
      new RegExp(`123456789: HTTP ${status} \\(attempt 1/2\\)`)
    );
    assert.equal(calls, 1);
  }
});

test("a 504 retries once, but redirects or unknown request errors do not", async () => {
  let calls = 0;
  await assert.rejects(
    fetchPublicBody(post, {
      request: async () => {
        if (++calls === 1) return new Response(null, { status: 504 });
        throw new TypeError("unexpected redirect");
      },
      wait: async () => {},
      warn: () => {},
    }),
    /123456789: request error \(attempt 2\/2\)/
  );
  assert.equal(calls, 2);
});

test("invalid IDs cannot cause a network request", async () => {
  await assert.rejects(
    fetchPublicBody(
      { id: "../" },
      {
        request: async () => assert.fail("invalid ID should not fetch"),
      }
    ),
    /Invalid source ID/
  );
});
