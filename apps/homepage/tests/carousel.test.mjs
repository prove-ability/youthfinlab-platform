import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const read = (p) => fs.readFile(new URL("../" + p, import.meta.url), "utf8");

test("homepage carousels stay rotating on iOS WebKit and reduced-motion devices", async () => {
  const [stats, reviews, recruit, track, css] = await Promise.all([
    read("components/home/Stats.tsx"),
    read("components/home/Reviews.tsx"),
    read("app/recruit/page.tsx"),
    read("components/home/CarouselTrack.tsx"),
    read("app/globals.css"),
  ]);

  for (const [name, source] of [
    ["Stats.tsx", stats],
    ["Reviews.tsx", reviews],
    ["recruit/page.tsx", recruit],
  ]) {
    assert.match(source, /CarouselTrack/, `${name} should use CarouselTrack`);
    assert.doesNotMatch(
      source,
      /motion-reduce:animate-none/,
      `${name} must not halt carousel animation under reduced motion`
    );
  }

  assert.match(track, /track\.animate\(/);
  assert.match(track, /translate3d\(-50%, 0, 0\)/);
  assert.match(track, /updateTiming/);

  assert.match(css, /\.home-carousel-track\s*\{[^}]*width:\s*max-content/);
  assert.match(
    css,
    /@keyframes home-carousel-scroll[\s\S]*translate3d\(-50%, 0, 0\)/
  );
  assert.match(css, /\*:not\(\.home-carousel-track\)/);
});
