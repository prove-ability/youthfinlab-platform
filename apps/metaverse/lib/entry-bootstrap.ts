// This must run before the app bundle. A missing bootstrap chunk cannot trigger
// the React error boundary or the server-action recovery in EntryClient.
export const entryBootstrap = String.raw`
(() => {
  const path = location.pathname;
  if (path !== "/" && path !== "/qr-login") return;

  const key = "finplay:bootstrap-retry";
  const controller = new AbortController();
  const signal = controller.signal;
  const stop = () => controller.abort();
  let pending = false;

  function retry() {
    if (pending || signal.aborted) return;
    pending = true;
    setTimeout(() => {
      if (signal.aborted || location.pathname !== path || !navigator.onLine) return;
      try {
        const now = Date.now();
        if (now - Number(sessionStorage.getItem(key)) < 90000) return;
        sessionStorage.setItem(key, String(now));
      } catch {
        // A blocked session store must never cause a reload loop.
        return;
      }
      location.reload();
    }, 1200);
  }

  addEventListener("finplay:interactive", stop, { signal });
  addEventListener("input", stop, { capture: true, signal });
  addEventListener("pagehide", stop, { signal });
  addEventListener("error", (event) => {
    const el = event.target;
    if (!(el instanceof HTMLScriptElement) || !el.src) return;
    const url = new URL(el.src);
    if (url.origin === location.origin && /^\/_next\/static\/chunks\/[\w~-]+\.js$/.test(url.pathname)) retry();
  }, { capture: true, signal });
})();
`;
