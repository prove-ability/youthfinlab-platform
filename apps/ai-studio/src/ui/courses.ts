import { get } from "./dom";
import { trackSelection } from "./glass";
export function mountCourses() {
  const filters = get("#filters");
  const buttons = Array.from(filters.querySelectorAll("button"));
  function showCourse(selected: HTMLButtonElement) {
    for (const button of buttons) {
      const active = selected === button;
      button.setAttribute("aria-pressed", String(active));
      get("#" + button.getAttribute("aria-controls")).hidden = !active;
    }
  }

  for (const button of buttons) {
    button.onclick = () => showCourse(button);
  }
  function restoreCourse() {
    const button = [...buttons].find(
      (item) => item.getAttribute("aria-controls") === location.hash.slice(1),
    );
    if (button || !location.hash || location.hash === "#courses") {
      showCourse(button ?? buttons[0]);
      if (button) {
        button.focus({ preventScroll: true });
        get("#courses").scrollIntoView();
      }
    }
  }
  window.addEventListener("hashchange", restoreCourse);
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "header nav a",
  )) {
    link.addEventListener("click", (event) => {
      if (
        location.hash &&
        link.hash === location.hash &&
        ["#vibe", "#automation", "#courses"].includes(link.hash)
      ) {
        event.preventDefault();
        restoreCourse();
        if (link.hash === "#courses") get("#courses").scrollIntoView();
      }
    });
  }

  showCourse(buttons[0]);
  filters.hidden = false;
  restoreCourse();

  trackSelection(filters, '[aria-pressed="true"]');
}
