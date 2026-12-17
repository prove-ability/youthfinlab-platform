import { get } from "./dom";
import { trackSelection } from "./glass";
export function mountDock() {
  // The course examples section belongs to Programs, the business footer to Contact.
  const dock = get(".dock");
  const dockLinks = [...dock.querySelectorAll("a")];
  const sections = dockLinks.map((link) =>
    link.getAttribute("href")?.startsWith("#") && link.hash
      ? document.querySelector(link.hash)
      : null,
  );
  const initial =
    location.pathname === "/work"
      ? 2
      : location.pathname.startsWith("/courses/")
        ? 1
        : 0;
  let pendingFrame = false;

  function updateDock() {
    pendingFrame = false;
    if (!dock.getClientRects().length) return;
    let index = initial;
    const threshold = Math.min(innerHeight * 0.28, 200);
    for (let i = 1; i < sections.length; i++) {
      const section = sections[i];
      if (section && section.getBoundingClientRect().top <= threshold)
        index = i;
    }
    const active = dockLinks[index];
    if (active.hasAttribute("aria-current")) return;
    dock.querySelector("[aria-current]")?.removeAttribute("aria-current");
    active.setAttribute("aria-current", "location");
  }

  function queueDockUpdate() {
    if (pendingFrame) return;
    pendingFrame = true;
    requestAnimationFrame(updateDock);
  }

  window.addEventListener("scroll", queueDockUpdate, { passive: true });
  window.addEventListener("resize", queueDockUpdate);
  window.addEventListener("pageshow", queueDockUpdate);
  document.addEventListener("focusout", queueDockUpdate);
  new ResizeObserver(queueDockUpdate).observe(document.body);
  queueDockUpdate();

  trackSelection(dock, '[aria-current="location"]');
}
