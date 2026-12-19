import type { InquiryRequest } from "../src/api/contract";
import { checkSculptureMotion } from "./sculpture-motion";
async function check(frame: HTMLIFrameElement) {
  const win = frame.contentWindow as
    | (Window & typeof globalThis & { calls: InquiryRequest[] })
    | null;
  if (!win) throw Error("Missing frame");
  const doc = win.document;
  const find = <T extends HTMLElement = HTMLElement>(
    selector: string,
    root: ParentNode = doc,
  ): T => {
    const element = root.querySelector<T>(selector);
    if (!element) throw Error("Missing " + selector);
    return element;
  };
  const assert = (ok: unknown, message: string) => {
    if (!ok) throw Error(message);
  };
  const width = win.innerWidth;
  const checkWidth = () =>
    assert(
      doc.documentElement.scrollWidth <= width,
      "horizontal overflow " + doc.documentElement.scrollWidth,
    );
  checkWidth();
  const dock = find(".dock");
  const mobile = win.matchMedia(
    "(max-width: 1024px), (pointer: coarse) and (max-width: 1366px)",
  ).matches;
  assert(Boolean(dock.getClientRects().length) === mobile, "dock breakpoint");
  if (mobile) {
    const settle = () =>
      new Promise<void>((resolve) =>
        win.requestAnimationFrame(() =>
          win.requestAnimationFrame(() => resolve()),
        ),
      );
    for (const link of dock.querySelectorAll("a")) {
      if (!link.hash) {
        assert(link.getAttribute("href") === "/work", "work link");
        continue;
      }
      const section = find(link.hash);
      win.scrollTo({
        top: section.getBoundingClientRect().top + win.scrollY,
        behavior: "instant",
      });
      await settle();
      assert(
        link.getAttribute("aria-current") === "location",
        "active " + link.hash,
      );
      assert(
        dock.style.getPropertyValue("--x") === link.offsetLeft + "px",
        "dock lens position",
      );
      const box = link.getBoundingClientRect();
      assert(
        box.width >= 44 && box.height >= 44 && box.bottom <= win.innerHeight,
        "touch area",
      );
    }
    win.scrollTo({
      top: doc.documentElement.scrollHeight,
      behavior: "instant",
    });
    await settle();
    assert(
      find("footer p").getBoundingClientRect().bottom <=
        dock.getBoundingClientRect().top,
      "footer overlap",
    );
    find<HTMLTextAreaElement>("textarea").focus();
    assert(!dock.getClientRects().length, "keyboard");
    find<HTMLTextAreaElement>("textarea").blur();
    win.scrollTo({ top: 0, behavior: "instant" });
  }
  await checkSculptureMotion(frame);
  assert(doc.querySelectorAll("#filters button").length === 3, "three courses");
  assert(!doc.querySelector("#method figure, #compare"), "no worksheet");
  assert(doc.querySelectorAll("#method details").length === 3, "course examples");
  assert(!!doc.querySelector('#method a[href="/work#samples"]'), "samples link");
  for (const button of doc.querySelectorAll<HTMLButtonElement>(
    "#filters button",
  )) {
    button.click();
    await Promise.resolve();
    const track = find("#filters");
    assert(
      track.style.getPropertyValue("--x") === button.offsetLeft + "px" &&
        track.style.getPropertyValue("--y") === button.offsetTop + "px",
      "program lens position",
    );
    const panel = find(".course:not([hidden])");
    assert(panel.id === button.getAttribute("aria-controls"), "wrong course");

    find('a[href="#contact"]', panel).click();
    assert(
      doc.activeElement === find("[name=organization]"),
      "course inquiry focus",
    );
    assert(
      find<HTMLSelectElement>("[name=program]").value === panel.id,
      "course selection",
    );
    const hours = find<HTMLSelectElement>("[name=hours]");
    assert(!!hours.offsetWidth, "hours visibility");
    assert(hours.value === "", "reset hours");
    if (panel.id !== "instagram") hours.value = "16";
    if (panel.id === "vibe")
      assert(
        find<HTMLTextAreaElement>("textarea").placeholder.includes("웹페이지"),
        "coding hint",
      );
    checkWidth();
  }
  const form = find<HTMLFormElement>("form");
  const field = (name: keyof InquiryRequest) =>
    find<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`, form);
  const agreement = find<HTMLInputElement>("[name=agreement]");
  const submit = find<HTMLButtonElement>('[type="submit"]');
  const fill = (name: keyof InquiryRequest, value: string) => {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
  };
  const inquire = (area: string, target: HTMLElement) => {
    find(area + ' a[href="#contact"]').click();
    assert(
      doc.activeElement === target,
      area + " focus " + target.getAttribute("name"),
    );
    assert(win.location.hash === "#contact", "contact history");
  };
  fill("organization", "  ");
  inquire("header", field("organization"));
  fill("organization", "학교");
  inquire(".hero", field("name"));
  fill("name", "예시");
  inquire("#instructor", field("phoneNumber"));
  fill("phoneNumber", "01000000000");
  if (mobile) field("phoneNumber").blur();
  inquire(mobile ? ".dock" : "header", field("details"));
  fill("details", "가상 수업");
  inquire("header", agreement);
  assert(
    !agreement.checked && win.calls.length === 0,
    "no implicit consent or submission",
  );
  assert(!form.checkValidity(), "missing consent allowed");
  find("[name=agreement]").click();
  inquire("header", submit);
  assert(win.calls.length === 0, "focus only");
  if (mobile) {
    const choice = find<HTMLSelectElement>("[name=program]");
    choice.value = "vibe";
    choice.dispatchEvent(new win.Event("change"));
    find<HTMLSelectElement>("[name=hours]").value = "16";
  }
  submit.click();
  submit.click();
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert(
    win.calls.length === 1 && win.calls[0].program === (mobile ? "vibe" : "instagram") &&
      win.calls[0].details === (mobile ? "[희망 교육 시간: 16시간]\n가상 수업" : "가상 수업"),
    "submission count or payload",
  );
  if (submit.disabled) inquire("header", find('[role="status"]'));
  const message = find('[role="status"]').textContent ?? "";
  if (width === 390)
    assert(
      submit.disabled && message.includes("확인하지 못"),
      "uncertain delivery",
    );
  else if (width === 768)
    assert(!submit.disabled && message.includes("입력 내용"), "bad input");
  else assert(submit.disabled && message.includes("접수되었습니다"), "success");
  checkWidth();
}

async function checkWork(frame: HTMLIFrameElement) {
  const doc = frame.contentDocument!;
  const click = (selector: string) =>
    doc.querySelector<HTMLElement>(selector)!.click();
  const verify = (ok: boolean, label: string) => {
    if (!ok) throw Error(label);
  };
  verify(
    doc.documentElement.scrollWidth <= frame.contentWindow!.innerWidth,
    "gallery width",
  );
  click(".cards + .pager button:first-child");
  verify(
    !doc.querySelector<HTMLElement>(".cards .poster:last-child")!.hidden,
    "last card",
  );
  click(".cards + .pager button:last-child");
  verify(
    !doc.querySelector<HTMLElement>(".cards .poster:first-child")!.hidden,
    "first card",
  );
  click(".player button");
  verify(doc.querySelector(".reel")!.classList.contains("playing"), "play");
  click(".player button");
  verify(!doc.querySelector(".reel")!.classList.contains("playing"), "pause");
  click(".tiles button");
  click(".tiles button");
  verify(doc.querySelectorAll("[data-state=open]").length === 1, "same tile");
  click(".game .pager button");
  verify(doc.querySelectorAll("[data-state=down]").length === 8, "reset");
}
function mount([source, work]: [string, string]) {
  const motion = Number(new URLSearchParams(location.search).get("motion"));
  const motionOnly = [320, 390, 768, 1024, 1440].includes(motion);
  const widths = motionOnly ? [motion] : [320, 390, 768, 1024, 1440, 375];
  // Each canvas needs a real intermediate frame before its 760 ms turn ends.
  // Keep all result slots visible while running one viewport at a time.
  let queue = Promise.resolve();
  for (const width of widths) {
    const gallery = width === 375 && !motionOnly;
    const result = document.createElement("p");
    const frame = document.createElement("iframe");
    frame.width = String(width);
    frame.height = "850";
    document.body.append(result);
    queue = queue.then(async () => {
      await new Promise<void>((resolve) => {
        frame.onload = () => resolve();
        frame.srcdoc = gallery ? work : source;
        result.after(frame);
      });
      frame.onload = null;
      try {
        if (motionOnly) {
          const stats = await checkSculptureMotion(frame, true);
          result.dataset.motion = JSON.stringify(stats);
        } else if (gallery) await checkWork(frame);
        else await check(frame);
        result.textContent = width + " PASS";
      } catch (error) {
        result.textContent = width + " FAIL " + String(error);
      }
      frame.contentWindow?.scrollTo({ top: 0, behavior: "instant" });
    });
  }
}

mount(JSON.parse(document.getElementById("source")?.textContent ?? ""));
