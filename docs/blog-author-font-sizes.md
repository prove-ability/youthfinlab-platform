# Blog author font sizes

Only article body sizes are imported. The page H1, font family, colors, spacing rules, images and URLs stay unchanged. SmartEditor author/desktop size classes and default body (15), quotation (19), citation/caption (13) rules are mapped from viewer 1.78.1. Explicit bounded px/pt values are converted to numeric sizes. Unknown editor size classes fail collection rather than silently guessing.

The renderer converts numbers to rem (16px reference) to honor browser text enlargement. It uses these author sizes on mobile too; it does not reproduce Naver mobile viewer's separate automatic size adjustments, fonts or layout.

59 existing snapshots were enriched from their original reviewed source cache. Removing the added size fields and caption/table inline-size data produces the original snapshots exactly. The refresh script refuses source content changes and completes every comparison before writing. New RSS entries use the same parser; already published snapshots still require an explicit refresh.

Validation: homepage production build/TypeScript; 21 homepage tests; lint no errors (two existing config warnings). Chrome desktop: body 15px, quotation 19px, section label 24px; H1 unchanged 44px. Mobile dark 390px: same author sizes, H1 unchanged 28px, no horizontal overflow. Browser root text enlargement remains supported through rem.

References:
- https://editor-static.pstatic.net/v/basic/1.78.1/css/se.viewer.desktop.css
- Modern Web Guidance typography: prefer rem to honor browser font-size preferences.
