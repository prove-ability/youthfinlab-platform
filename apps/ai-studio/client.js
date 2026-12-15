const $ = selector => document.querySelector(selector);
const form = $("form");
const fields = form.elements;
const statusBox = $('[role="status"]');
const submit = $('button[type="submit"]');
const filters = $("#filters");
const compare = $("#compare");

compare.hidden = false;
compare.onclick = () => {
  const revised = !$("#draft").hidden;
  $(".sheet").classList.toggle("show-revision", revised);
  $("#draft").hidden = revised;
  $("#revision").hidden = !revised;
  compare.textContent = revised ? "AI 초안 다시 보기 ↻" : "고쳐 쓴 문장 보기 ↻";
};

function showCourse(selected) {
  for (const button of filters.children) {
    const active = selected === button;
    button.setAttribute("aria-pressed", String(active));
    document.getElementById(button.getAttribute("aria-controls")).hidden = !active;
  }
}

for (const button of filters.children) {
  button.onclick = () => showCourse(button);
}
function restoreCourse() {
  const button = [...filters.children].find(item => item.getAttribute("aria-controls") === location.hash.slice(1));
  if (button || !location.hash || location.hash === "#courses") {
    showCourse(button ?? filters.firstElementChild);
    if (button) {
      button.focus({preventScroll: true});
      $("#courses").scrollIntoView();
    }
  }
}
window.addEventListener("hashchange", restoreCourse);
for (const link of document.querySelectorAll("header nav a")) {
  link.addEventListener("click", event => {
    if (location.hash && link.hash === location.hash && ["#vibe", "#automation", "#courses"].includes(link.hash)) {
      event.preventDefault();
      restoreCourse();
      if (link.hash === "#courses") $("#courses").scrollIntoView();
    }
  });
}

const defaultHint = fields.details.placeholder;
function updateHint() {
  fields.details.placeholder = ({
    vibe: "만들고 싶은 웹페이지, 참여 인원, 코딩 경험과 희망 일정을 적어 주세요.",
    automation: "사용 도구, 반복 업무와 빈도, 가장 시간이 걸리는 단계를 적어 주세요.",
    custom: "원하는 교육이나 상담 주제와 희망 일정을 적어 주세요.",
  })[fields.program.value] ?? defaultHint;
}
fields.program.onchange = updateHint;
updateHint();
for (const link of document.querySelectorAll('a[href="#contact"]')) {
  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const panel = link.closest(".course");
    if (panel && !fields.program.disabled) {
      fields.program.value = panel.id;
      updateHint();
    }

    if (location.hash !== "#contact") history.pushState(null, "", location.href.split("#")[0] + "#contact");
    const empty = [...fields].find(field => field.required && !field.disabled &&
      (field.type === "checkbox" ? !field.checked : !field.value.trim()));
    const target = empty ?? (submit.disabled ? statusBox : submit);
    // Keep focus in the tap handler so mobile browsers can open the keyboard.
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center" });
  });
}
showCourse(filters.firstElementChild);
filters.hidden = false;
restoreCourse();

function announce(message) {
  statusBox.textContent = message;
  statusBox.focus();
}

function validate(input) {
  input.setCustomValidity("");
  if (!input.value.trim()) {
    input.setCustomValidity("공백 외에 내용을 입력해 주세요.");
  } else if (input.name === "phoneNumber" && !/^010\d{7,8}$/.test(input.value.replace(/[ -]/g, ""))) {
    input.setCustomValidity("010으로 시작하는 휴대전화 번호를 입력해 주세요.");
  }
  return input.reportValidity();
}

form.oninput = event => event.target.setCustomValidity("");
form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  for (const key of ["organization", "name", "phoneNumber", "details"]) {
    if (!validate(fields.namedItem(key))) return;
  }

  const body = JSON.stringify(Object.fromEntries(new FormData(form)));
  const controls = [...fields];
  controls.forEach(control => { control.disabled = true });
  statusBox.textContent = "전송 중입니다…";
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(22000),
    });
    if ([400, 413].includes(response.status)) {
      controls.forEach(control => { control.disabled = false });
      announce("입력 내용을 확인해 주세요. 특수문자가 많으면 문의 내용을 짧게 줄여 주세요.");
      return;
    }
    if (!response.ok || (await response.json()).success !== true) throw Error();
    form.reset();
    submit.textContent = "문의 접수 완료";
    announce("문의가 접수되었습니다. 남겨주신 연락처로 답변드릴게요.");
  } catch {
    // Notion may already have saved the inquiry before Slack failed.
    submit.textContent = "접수 확인 필요";
    announce("접수 여부를 확인하지 못했습니다. 다시 보내기 전에 페이지 하단의 이메일로 접수 여부를 문의해 주세요.");
  }
};
form.hidden = false;

// The worksheet explanation belongs to Programs, the business footer to Contact.
const dock = $(".dock");
const dockLinks = [...dock.querySelectorAll("a")];
const sections = dockLinks.map(link => document.getElementById(link.hash.slice(1)));
let pendingFrame = false;

function updateDock() {
  pendingFrame = false;
  if (!dock.getClientRects().length) return;
  let index = 0;
  const threshold = Math.min(innerHeight * 0.28, 200);
  for (let i = 1; i < sections.length; i++) {
    if (sections[i].getBoundingClientRect().top <= threshold) index = i;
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

// Keep the existing anchor and button semantics. Position a single lens behind each group.
function trackSelection(group, selector) {
  function place() {
    const item = group.querySelector(selector);
    if (!item || !item.offsetWidth) return;
    const {offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h} = item;
    for (const [key, value] of Object.entries({ x, y, w, h })) {
      group.style.setProperty("--" + key, value + "px");
    }
    group.classList.add("ready");
  }
  new MutationObserver(place).observe(group, {
    subtree: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed"],
  });
  const resize = new ResizeObserver(place);
  resize.observe(group);
  for (const item of group.children) resize.observe(item);
  // ResizeObserver positions the lens after layout, before the first paint.
}
trackSelection(dock, '[aria-current="location"]');
trackSelection(filters, '[aria-pressed="true"]');

for (const button of document.querySelectorAll(".btn, #compare")) {
  button.addEventListener("pointerdown", event => {
    const rect = button.getBoundingClientRect();
    button.style.setProperty("--px", event.clientX - rect.left + "px");
    button.style.setProperty("--py", event.clientY - rect.top + "px");
  });
}
