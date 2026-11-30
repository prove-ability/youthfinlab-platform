# Professional homepage refresh — 2026-11-30

## Scope and decisions

Homepage only. Reference the editorial hierarchy and calm surfaces of https://toss.im/career/article and https://toss.im/career/culture without copying their content or identity. Retain all educational copy, programs, numbers, review text, article URLs, inquiry flow and social links. No changes to shared brand tokens, Instagram, Studio or game apps.

Restore the original white sprout symbol on green from the pre-refresh homepage baseline (not a regenerated character). Header/footer, favicon/touch icons and sharing art use this identity. Keep the approved felt mascot only in the floating 1:1 inquiry link.

Replace the animated WebGL hero with responsive editorial typography. Remove decorative 3D objects from statistics, make partner names stationary and readable, replace the program card grid with aligned rows, and let visitors scroll reviews at their own pace. Keep the native review scrollbar and keyboard focus affordance. White/neutral surfaces and the original green accent support light/dark themes.

Dependency graph: original asset evidence → homepage-local tokens/layout → icon and sharing derivatives → regression checks/build → actual browser review → PR. Production release requires review.

## Verification

- ESLint: 0 errors, 2 existing configuration export warnings.
- TypeScript: passed.
- Existing 25 tests passed, including original blog records/URLs, content extraction, inquiry API/source preservation, SEO/canonicals and image dimensions.
- Migration checksum guard retains the original immutable manifest and uses an explicit, bounded approved-brand-assets checksum map only for these identity files.
- Next production build: passed, 72 generated pages. Existing baseline-browser-mapping and module-type warnings remain.
- Chrome DevTools: desktop 1440px and mobile emulation 390px, light/dark, no page horizontal overflow; one H1; canonical unchanged. Mascot occurs only within the inquiry CTA.
- Mobile menu opens/closes; theme switching works; reviews remain scrollable. Homepage console has no errors/warnings. No real inquiry submission.
- Shared packages and the other three apps are unchanged; deployment impact is homepage only.

## Content caveat, unchanged by this design PR

The existing `app/constants/reviews.ts` describes its reviews as example data. This PR preserves them per the content scope. Confirm real testimonial provenance before production approval; visual refinement is not evidence of their authenticity. Existing education metrics likewise have not been independently reverified in this design task.

## Guidance

Modern Web Guidance `responsive-design`: combine rem and viewport units in clamp, with maximum less than 2.5× minimum (3rem–6.75rem); reserve logo dimensions. No newer platform dependency or polyfill introduced.
