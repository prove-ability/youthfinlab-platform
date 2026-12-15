// A self-contained browser fixture. Build locally, then open dist-check/index.html.
// No network requests are allowed from the test frames.
import { mkdirSync, writeFileSync } from "node:fs";
import worker from "./dist/_worker.js";

const response = await worker.fetch(new Request("https://example.org/"));
const html = await response.text();
const mock = `<script>
  window.calls = [];
  window.fetch = async (url, options) => {
    calls.push(JSON.parse(options.body));
    if (innerWidth === 390) throw Error();
    if (innerWidth === 768) return Response.json({success:false}, {status:400});
    return Response.json({success:true});
  };
</script>`;

async function check(frame) {
  const win = frame.contentWindow;
  const doc = win.document;
  const find = selector => doc.querySelector(selector);
  const assert = (ok, message) => { if (!ok) throw Error(message) };
  const width = win.innerWidth;
  const checkWidth = () => assert(doc.documentElement.scrollWidth <= width, "horizontal overflow " + doc.documentElement.scrollWidth);
  checkWidth();
  const dock = find(".dock");
  const mobile = win.matchMedia("(max-width: 1024px), (pointer: coarse) and (max-width: 1366px)").matches;
  assert(Boolean(dock.getClientRects().length) === mobile, "dock breakpoint");
  if (mobile) {
    const settle = () => new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve)));
    for (const link of dock.querySelectorAll("a")) {
      const section = doc.getElementById(link.hash.slice(1));
      win.scrollTo({ top: section.getBoundingClientRect().top + win.scrollY, behavior: "instant" });
      await settle();
      assert(link.getAttribute("aria-current") === "location", "active " + link.hash);
      assert(dock.style.getPropertyValue("--x") === link.offsetLeft + "px", "dock lens position");
      const box = link.getBoundingClientRect();
      assert(box.width >= 44 && box.height >= 44 && box.bottom <= win.innerHeight, "touch area");
    }
    win.scrollTo({ top: doc.documentElement.scrollHeight, behavior: "instant" });
    await settle();
    assert(find("footer p").getBoundingClientRect().bottom <= dock.getBoundingClientRect().top, "footer overlap");
    find("textarea").focus();
    assert(!dock.getClientRects().length, "keyboard");
    find("textarea").blur();
    win.scrollTo({ top: 0, behavior: "instant" });
  }
  const live = find('#draft').closest('[aria-live="polite"][aria-atomic="true"]');
  assert(live?.contains(find("#revision")), "both worksheet states announced");
  find("#compare").click();
  assert(!find("#revision").hidden && find("#draft").hidden, "revision");
  find("#compare").click();
  for (const button of doc.querySelectorAll("#filters button")) {
    button.click();
    await Promise.resolve();
    const track = find("#filters");
    assert(track.style.getPropertyValue("--x") === button.offsetLeft + "px" &&
      track.style.getPropertyValue("--y") === button.offsetTop + "px", "program lens position");
    const panel = find(".course:not([hidden])");
    assert(panel.id === button.getAttribute("aria-controls"), "wrong course");

    panel.querySelector("a").click();
    assert(doc.activeElement === find("[name=organization]"), "course inquiry focus");
    assert(find("[name=program]").value === panel.id, "course selection");
    if (panel.id === "automation") assert(find("textarea").placeholder.includes("사용 도구"), "automation hint");
    if (panel.id === "vibe") assert(find("textarea").placeholder.includes("웹페이지"), "coding hint");
    checkWidth();
  }
  const form = find("form");
  const submit = find('[type="submit"]');
  const fill = (name, value) => {
    const input = form.elements.namedItem(name);
    input.value = value;
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
  };
  const inquire = (area, target) => {
    find(area + ' a[href="#contact"]').click();
    assert(doc.activeElement === target, area + " focus " + target.name);
    assert(win.location.hash === "#contact", "contact history");
  };
  fill("organization", "  ");
  inquire("header", form.elements.organization);
  fill("organization", "학교");
  inquire(".hero", form.elements.namedItem("name"));
  fill("name", "예시");
  inquire("#instructor", form.elements.phoneNumber);
  fill("phoneNumber", "01000000000");
  if (mobile) doc.activeElement.blur();
  inquire(mobile ? ".dock" : "header", form.elements.details);
  fill("details", "가상 수업");
  inquire("header", form.elements.agreement);
  assert(!form.elements.agreement.checked && win.calls.length === 0, "no implicit consent or submission");
  assert(!form.checkValidity(), "missing consent allowed");
  find("[name=agreement]").click();
  inquire("header", submit);
  assert(win.calls.length === 0, "focus only");
  submit.click();
  submit.click();
  await new Promise(resolve => setTimeout(resolve, 60));
  assert(win.calls.length === 1 && win.calls[0].program === "automation", "submission count or payload");
  if (submit.disabled) inquire("header", find('[role="status"]'));
  const message = find('[role="status"]').textContent;
  if (width === 390) assert(submit.disabled && message.includes("확인하지 못"), "uncertain delivery");
  else if (width === 768) assert(!submit.disabled && message.includes("입력 내용"), "bad input");
  else assert(submit.disabled && message.includes("접수되었습니다"), "success");
  checkWidth();
}

function mount(source) {
  for (const width of [320, 390, 768, 1024, 1440]) {
    const result = document.createElement("p");
    const frame = document.createElement("iframe");
    frame.width = width;
    frame.height = 850;
    frame.onload = async () => {
      frame.onload = null;
      try {
        await check(frame);
        result.textContent = width + " PASS";
      } catch (error) {
        result.textContent = width + " FAIL " + error.message;
      }
      frame.contentWindow.scrollTo({ top: 0, behavior: "instant" });
    };
    frame.srcdoc = source;
    document.body.append(result, frame);
  }
}
mkdirSync("dist-check", { recursive: true });
const fixture = html.replace("<head>", () => "<head>" + mock);
writeFileSync("dist-check/index.html", `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'">
<title>PROVE UI checks</title><body><script>
${check.toString()}
(${mount.toString()})(${JSON.stringify(fixture).replaceAll("<", "\\u003c")});
</script></body>`);
