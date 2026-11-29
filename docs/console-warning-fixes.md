# Console warning fixes (2026-11-29)

## Causes and scope
- Stock manifest and installation icons passed through the guest-session proxy. Without a session the browser received login HTML. Only the manifest, apple icon and flat PNG files under /icons are now public; protected game routes remain unchanged.
- Homepage Three.js 0.185.1 deprecates Clock. Timer.update()/getElapsed() preserves elapsed seconds, animation speed and offscreen return behavior; cleanup disposes the timer. Existing WebGL fallback, motion preference and intersection handling remain.
- Homepage Link viewport prefetch requested blog-list CSS without applying it on the home route. Four /blog links in Header, Hero and Footer now use prefetch=false. Navigation stays client-side; the first blog visit loads route assets on click. No global prefetch disable or console suppression.

## Validation
- Homepage and stock production builds including TypeScript pass.
- Root tests: 72 pass, including 12 new public-asset/protected-path cases. Homepage tests: 17 pass. Homepage lint: no errors; two pre-existing configuration warnings.
- Chrome DevTools against production builds: manifest 200 application/manifest+json; three declared icons 200 image/png, no redirects; login console clean.
- Homepage desktop/light and 390px mobile/dark: no horizontal overflow or console warnings/errors. Initial home has no unused style preload. Clicking the blog link renders 59 post links and attaches its stylesheet.
- Runtime draw-call probe: normal motion renders frames; reduced motion retains the canvas without ongoing draw calls. Original prototypes restored after probe.
- No operational transactions, saves or inquiry submissions.

## References
- https://threejs.org/docs/pages/Timer
- https://nextjs.org/docs/app/guides/prefetching
- Modern Web Guidance performance: distinguish viewport preload from next-page prefetch; preserve existing dynamic Three.js import.
