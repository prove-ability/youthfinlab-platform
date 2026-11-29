# Blog image space reservation

Some source images omit data-width/data-height. The old collector retained no dimensions, so loading=lazy could initially allocate no image space.

- Existing archive: 295 images; filled 17 missing entries from 12 unique original image files. Only width/height changed; text, sizes, URLs and links were deep-compared with the prior archive.
- Collection now accepts HTML width/height as well as data attributes. Missing dimensions are measured using sharp metadata during collection, never in the page request or client bundle.
- Fetches are limited to approved image hosts, no redirects, 20 seconds and 20 MiB. Failed metadata prevents writing an incomplete new snapshot. Duplicate URLs share a collection cache.
- All body images carry width/height plus aspect-ratio. Existing max-width:100% and height:auto retain responsive layout.
- sharp 0.34.5 was already in the dependency graph; it is now an explicit homepage dev dependency. Frozen lockfile installation passed; no library version upgrades.

Validation: homepage build/TypeScript, 25 tests, lint no errors (2 existing config warnings).
Mobile Chrome 390px, images held before network completion: three image heights 255.625/458.1875/120.328125px. After all images decoded, heights were identical. This demonstrates no image-induced layout jump for the sampled page, not a site-wide field CLS score.
Modern Web Guidance performance: explicit dimensions reserve aspect ratio before lazy images load.
