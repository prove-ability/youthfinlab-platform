# Homepage Lighthouse follow-up

Scope: homepage only; follows the archived-image dimension fix in PR #25. Existing post text, author font sizes, URLs, forms, brand assets and game apps are preserved.

## Changes
- Replace the full Pretendard CSS import with a head stylesheet for the same v1.3.9 dynamic subset, plus preconnect. Browser Unicode ranges select needed glyph files; existing system font fallback remains. Official source: https://github.com/orioncactus/pretendard
- Render the persisted blog list on the server instead of waiting for hydration and /api/blog. The API and archive sync remain intact. Keep thumbnail size/crop and original links.
- Prebuild all 59 archived detail routes using generateStaticParams: description/canonical are in initial head, not late streamed metadata. Unknown slugs still return 404.
- Fix the home wordmark accessible name, rating image role, blog h1/h2 outline and detail main landmark. Raise small-text contrast without changing panel brand colors.
- Retain the two animated hero blobs, shaders, pointer interaction, CSS fallback and reduced-motion support. Reduce mesh detail 48 to 24. Dark-only opacity prevents bright green blobs washing out white titles.

## Evidence
Lighthouse CLI 13.6.0; local production Next build; default mobile simulated throttling (4x CPU, 150ms RTT). These are lab samples, not field CrUX or production/CDN results. Existing browser workload and network introduce variability. Baseline already includes PR #25 image dimensions.

| Page | Performance before → final | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 80 → 82 | 92 → 100 | 100 → 100 | 92 → 100 |
| Blog list | 71 → 91 | 98 → 100 | 100 → 100 | 100 → 100 |
| Representative detail | 99 → 100 | 98 → 100 | 100 → 100 | 92 → 100 |

An immediately preceding candidate measured 86/92/98. Do not imply repeatable large speed gains from a few score points. The consistent change is transferred payload: home 3,768 → 1,299 KiB; list about 2,964 → 1,124 KiB; detail about 4,491 → 1,929 KiB. Raw numeric summaries and both candidate/final runs are in lighthouse-summary.json. Original full reports remain local in Documents/Codex/lh-*-{before,final,release}.json.

Remaining: home TBT 730ms in final simulated mobile run (550ms in previous run), including Three.js initialization; retain the requested animated design. Framework legacy-JS/source-map diagnostics remain; do not expose production source maps merely to improve an unscored diagnostic. Detail CLS about 0.031 includes font/layout changes and is not a claim of zero CLS.

## Verification
- Production homepage build and TypeScript pass; 25 archive/branding/image/font tests pass.
- ESLint zero errors; two pre-existing config-export warnings remain.
- node apps/homepage/scripts/check-rendered-pages.mjs http://127.0.0.1:14366 verifies initial HTML for three routes, all 59 list entries, metadata, image dimensions and unknown-post 404.
- Chrome DevTools: 390px mobile light/dark and 1440px desktop visual checks, no horizontal overflow in detail, original image ratios retained, hero canvas present, home console no warnings/errors.
- Dark home Lighthouse snapshot: accessibility, best practices, SEO all 100. Browser trace (unthrottled local candidate) LCP 587ms and CLS 0.02 is separate from throttled CLI results.
- No real inquiry submitted. No production deployment. Only apps/homepage changed; unrelated admin screenshot remains untracked.

Modern Web Guidance: performance ("DO subset fonts", "DON'T use @import in CSS") and accessibility ("Use one <main> landmark per page", "Avoid skipped heading levels"). Applied native landmarks, appropriate accessible names and glyph subsets rather than replacing the design.
