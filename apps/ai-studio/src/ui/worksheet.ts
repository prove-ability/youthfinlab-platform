import { get } from "./dom";

export function mountWorksheet() {
  const options = get<HTMLFieldSetElement>("#compare");
  const feedback = get("#revision");
  const update = () => {
    const selected = options.querySelector<HTMLInputElement>("input:checked");
    feedback.textContent = !selected ? "" : selected.value === "6"
      ? "맞아요. ‘책 교환은 오후 6시까지예요.’로 고치면 돼요."
      : "오후 8시는 낭독회가 끝나는 시간이에요. 책 교환 일정을 다시 살펴보세요.";
  };
  options.hidden = false;
  options.addEventListener("change", update);
  update();
}
