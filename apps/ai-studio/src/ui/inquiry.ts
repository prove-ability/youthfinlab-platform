import type { InquiryRequest } from "../api/contract";
import { get } from "./dom";
import { submitInquiry } from "../api/client";
import { normalizePhone, type programs } from "../domain/inquiry";
export function mountInquiry() {
  const form = get<HTMLFormElement>("form");
  const statusBox = get('[role="status"]');
  const submit = get<HTMLButtonElement>('button[type="submit"]');
  const details = get<HTMLTextAreaElement>('[name="details"]');
  const program = get<HTMLSelectElement>('[name="program"]');
  const hours = get<HTMLSelectElement>('[name="hours"]');
  const timeLabel = get("#vibe-time");
  const controls = Array.from(
    form.querySelectorAll<
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement
      | HTMLButtonElement
    >("input, select, textarea, button"),
  );
  const course =
    document.querySelector<HTMLElement>("[data-course]")?.dataset.course;
  if (course) program.value = course;
  const defaultHint = details.placeholder;
  const hints: Partial<Record<(typeof programs)[number]["id"], string>> = {
    vibe: "예) 도서관 이용자 15명, 처음으로 웹페이지를 만들어 보고 싶습니다.",
    video: "예) 복지관 어르신 12명, 사진으로 짧은 영상을 만들고 싶습니다.",
    instagram: "예) 지역 상인 10명, 가게 홍보용 카드뉴스를 만들고 싶습니다.",
  };
  let lastProgram = program.value;
  function updateHint() {
    if (lastProgram !== program.value) hours.value = "";
    lastProgram = program.value;
    timeLabel.hidden = program.value === "custom";
    details.placeholder =
      Object.entries(hints).find(([id]) => id === program.value)?.[1] ??
      defaultHint;
  }
  program.onchange = updateHint;
  updateHint();
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    'a[href="#contact"]',
  )) {
    link.addEventListener("click", (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      const panel = link.closest(".course");
      if (panel && !program.disabled) {
        program.value = panel.id;
        updateHint();
      }

      if (location.hash !== "#contact")
        history.pushState(null, "", location.href.split("#")[0] + "#contact");
      const empty = controls.find(
        (field) =>
          "required" in field &&
          field.required &&
          !field.disabled &&
          (field instanceof HTMLInputElement && field.type === "checkbox"
            ? !field.checked
            : !field.value.trim()),
      );
      const target = empty ?? (submit.disabled ? statusBox : submit);
      // Keep focus in the tap handler so mobile browsers can open the keyboard.
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center" });
    });
  }
  function announce(message: string) {
    statusBox.textContent = message;
    statusBox.focus();
  }

  const inputs = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input:not([type=checkbox]), textarea",
  );
  for (const input of inputs) input.oninput = () => input.setCustomValidity("");
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    for (const input of inputs) {
      if (!input.value.trim())
        input.setCustomValidity("공백 외에 내용을 입력해 주세요.");
      else if (
        input.name === "phoneNumber" &&
        !normalizePhone(input.value.trim())
      )
        input.setCustomValidity(
          "010으로 시작하는 휴대전화 번호를 입력해 주세요.",
        );
      if (!input.reportValidity()) return;
    }
    const data = new FormData(form);
    const value = (key: keyof InquiryRequest) => String(data.get(key) ?? "");
    const prefix = program.value !== "custom" && hours.value ? `[희망 교육 시간: ${hours.value}시간]\n` : "";
    if (prefix.length + details.value.length > details.maxLength) {
      announce(`문의 내용을 ${details.maxLength - prefix.length}자 이내로 줄여 주세요.`);
      return;
    }
    const values: InquiryRequest = {
      organization: value("organization"),
      name: value("name"),
      phoneNumber: value("phoneNumber"),
      budget: value("budget"),
      program: value("program"),
      details: prefix + value("details"),
      agreement: value("agreement"),
    };
    controls.forEach((control) => (control.disabled = true));
    statusBox.textContent = "전송 중입니다…";
    const outcome = await submitInquiry(values);
    if (outcome === "invalid") {
      controls.forEach((control) => {
        control.disabled = false;
      });
      announce(
        "입력 내용을 확인해 주세요. 특수문자가 많으면 문의 내용을 짧게 줄여 주세요.",
      );
      return;
    }
    if (outcome === "accepted") {
      form.reset();
      updateHint();
      submit.textContent = "문의 접수 완료";
      announce("문의가 접수되었습니다. 남겨주신 연락처로 답변드릴게요.");
    } else {
      // Notion may already have saved the inquiry before Slack failed.
      submit.textContent = "접수 확인 필요";
      announce(
        "접수 여부를 확인하지 못했습니다. 다시 보내기 전에 페이지 하단의 이메일로 접수 여부를 문의해 주세요.",
      );
    }
  };
  form.hidden = false;
}
