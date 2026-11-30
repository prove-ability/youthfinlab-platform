# Professional homepage refresh — 2026-11-30

## Scope and decisions

Homepage only. Reference the editorial hierarchy and calm surfaces of https://toss.im/career/article and https://toss.im/career/culture without copying their content or identity. Retain all educational copy, programs, numbers, review text, article URLs, inquiry flow and social links. No changes to shared brand tokens, Instagram, Studio or game apps.

Restore the original white sprout symbol on green from the pre-refresh homepage baseline (not a regenerated character). Header/footer, favicon/touch icons and sharing art use this identity. Keep the approved felt mascot only in the floating 1:1 inquiry link.

Retain the original centered animated-gradient WebGL hero per the final user review. Remove decorative 3D objects from statistics, make partner names stationary and readable, replace the program card grid with aligned rows, and let visitors scroll reviews at their own pace. Keep the native review scrollbar and keyboard focus affordance. White/neutral surfaces and the original green accent support light/dark themes.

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

## Fixed homepage preview (2026-11-30)

- Stable review URL: https://preview.youthfinlab.com/
- Vercel project: bards-projects-fc0721ae/youthfinlab-homepage.
- Destination: Preview environment, currently branch `design/homepage-professional-editorial` (PR #26). Successful deployments of this branch update the same address.
- For future review branches, update this domain's Git branch assignment in Vercel Domains; the fixed address is not an automatic alias for every PR. Do not change its environment to Production or repoint www/apex domains.
- Vercel reports Valid Configuration. Authenticated browser verified the actual new homepage at this HTTPS address. An unauthenticated HTTP request redirects to Vercel login; existing deployment protection is retained.
- Production youthfinlab.com redirect and www.youthfinlab.com Production assignments remain unchanged. No Cloudflare DNS change was needed.

## Hero review follow-up

User requested the original top gradient section. Restore the existing Hero/BlobCanvas without changing its animation or copy; remove the unused editorial hero styles. Keep the new symbol and all remaining editorial sections. The down-arrow uses foreground contrast independently of the dark CTA panel. Existing reduced-motion handling and CSS fallback remain.
