// Keep the existing anchor and button semantics. Position a single lens behind each group.
export function trackSelection(group: HTMLElement, selector: string) {
  function place() {
    const item = group.querySelector<HTMLElement>(selector);
    if (!item || !item.offsetWidth) return;
    const {
      offsetLeft: x,
      offsetTop: y,
      offsetWidth: w,
      offsetHeight: h,
    } = item;
    for (const [key, value] of Object.entries({ x, y, w, h })) {
      group.style.setProperty("--" + key, value + "px");
    }
    group.classList.add("ready");
  }
  new MutationObserver(place).observe(group, {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-current", "aria-pressed"],
  });
  const resize = new ResizeObserver(place);
  resize.observe(group);
  for (const item of group.children) resize.observe(item);
  // ResizeObserver positions the lens after layout, before the first paint.
}
export function mountHighlights() {
  for (const button of document.querySelectorAll<HTMLElement>(
    ".btn, #compare",
  )) {
    button.addEventListener("pointerdown", (event) => {
      const rect = button.getBoundingClientRect();
      button.style.setProperty("--px", event.clientX - rect.left + "px");
      button.style.setProperty("--py", event.clientY - rect.top + "px");
    });
  }
}
